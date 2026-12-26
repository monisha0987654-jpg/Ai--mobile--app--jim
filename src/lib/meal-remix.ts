import { FOODS, type Food, type MealSlot } from '@/lib/food-catalog';
import {
  clampPortionScale,
  isFoodAllowed,
  isIndianFood,
  PORTION_STEPS,
} from '@/lib/nutrition-core';
import { resolveKetoCarbLimitG } from '@/lib/nutrition-targets';

export type RemixGoal =
  | 'target_fit'
  | 'high_protein'
  | 'lower_calorie'
  | 'indian_alt'
  | 'vegetarian'
  | 'similar';

export const REMIX_GOALS: { key: RemixGoal; label: string; hint: string }[] = [
  { key: 'target_fit', label: 'Target fit', hint: 'Matches remaining kcal & protein' },
  { key: 'indian_alt', label: 'Indian alt', hint: 'Comparable Indian veg & non-veg' },
  { key: 'high_protein', label: 'More protein', hint: 'Higher protein for this slot' },
  { key: 'lower_calorie', label: 'Lower calorie', hint: 'Lighter calorie option' },
  { key: 'vegetarian', label: 'Vegetarian', hint: 'Strict lacto-veg options' },
  { key: 'similar', label: 'Similar dish', hint: 'Same food category' },
];

const MAX_OPTIONS = 12;

export interface RemixTargetContext {
  dailyCaloriesTarget?: number;
  dailyProteinTargetG?: number;
  dailyCarbLimitG?: number | null;
  otherMealsCalories?: number;
  otherMealsProteinG?: number;
  otherMealsCarbsG?: number;
  currentSlotCalories?: number;
  currentSlotProteinG?: number;
  excludeFoodIds?: string[];
  userGoal?: string;
  isLowProteinCap?: boolean;
}

export interface RankedRemixOption {
  food: Food;
  recommendedQuantity: number;
  scaledCalories: number;
  scaledProteinG: number;
  scaledCarbsG: number;
  projectedDailyCalories: number;
  projectedDailyProteinG: number;
  projectedDailyCarbsG: number;
  withinCarbLimit: boolean;
  fitsDailyTargets: boolean;
  isIndianComparable: boolean;
  fitLabel: string;
}

function distance(a: Food, b: Food): number {
  return (
    Math.abs(a.calories - b.calories) / 100 +
    Math.abs(a.protein_g - b.protein_g) / 10 +
    Math.abs(a.carbs_g - b.carbs_g) / 20 +
    Math.abs(a.fat_g - b.fat_g) / 10
  );
}

export function recommendSwapQuantity(
  candidate: Food,
  slotCalorieBudget: number,
  slotProteinBudget: number,
  isLowProteinCap = false,
  slotCarbBudget: number | null = null,
): number {
  if (!Number.isFinite(slotCalorieBudget) || slotCalorieBudget <= 0) return 1;
  let bestQty = 1;
  let bestErr = Number.POSITIVE_INFINITY;

  for (const qty of PORTION_STEPS) {
    const cal = candidate.calories * qty;
    const pro = candidate.protein_g * qty;
    const carbs = candidate.carbs_g * qty;
    const calErr = Math.abs(cal - slotCalorieBudget) / Math.max(1, slotCalorieBudget);
    const proErr =
      slotProteinBudget > 0
        ? Math.abs(pro - slotProteinBudget) / Math.max(1, slotProteinBudget)
        : 0;
    const carbCapPenalty =
      slotCarbBudget !== null && carbs > slotCarbBudget
        ? 2.2 + ((carbs - slotCarbBudget) / Math.max(5, slotCarbBudget)) * 28
        : 0;
    const capPenalty =
      isLowProteinCap && slotProteinBudget > 0 && pro > slotProteinBudget * 1.05
        ? ((pro - slotProteinBudget * 1.05) / Math.max(1, slotProteinBudget)) * 20
        : 0;
    const devPenalty = Math.abs(qty - 1) * 0.015;
    const score = calErr * 1.2 + proErr * 1.05 + carbCapPenalty + capPenalty + devPenalty;
    if (score < bestErr) {
      bestErr = score;
      bestQty = qty;
    }
  }
  return clampPortionScale(bestQty);
}

export function scoreAndRankRemixOptions(
  source: Food,
  slot: MealSlot,
  goal: RemixGoal,
  dietaryPreference: string,
  foodPreferences: string[] = [],
  context?: RemixTargetContext,
): RankedRemixOption[] {
  const excludeSet = new Set(context?.excludeFoodIds ?? []);
  excludeSet.add(source.id);

  const hasTargets =
    typeof context?.dailyCaloriesTarget === 'number' &&
    context.dailyCaloriesTarget > 0 &&
    typeof context?.dailyProteinTargetG === 'number' &&
    context.dailyProteinTargetG > 0;

  const dailyCarbLimitG =
    context?.dailyCarbLimitG !== undefined
      ? context.dailyCarbLimitG
      : resolveKetoCarbLimitG(dietaryPreference, foodPreferences);

  const otherCal = context?.otherMealsCalories ?? 0;
  const otherPro = context?.otherMealsProteinG ?? 0;
  const otherCarbs = context?.otherMealsCarbsG ?? 0;
  const dailyCalTarget = context?.dailyCaloriesTarget ?? 2000;
  const dailyProTarget = context?.dailyProteinTargetG ?? 120;
  const slotCalBudget = hasTargets
    ? Math.max(120, dailyCalTarget - otherCal)
    : context?.currentSlotCalories ?? source.calories;
  const slotProBudget = hasTargets
    ? Math.max(5, dailyProTarget - otherPro)
    : context?.currentSlotProteinG ?? source.protein_g;
  const slotCarbBudget =
    dailyCarbLimitG !== null ? Math.max(0, dailyCarbLimitG - otherCarbs) : null;
  const isLowProteinCap =
    Boolean(context?.isLowProteinCap) ||
    (hasTargets && dailyProTarget / Math.max(1, dailyCalTarget) < 0.038);

  const baseCandidates = FOODS.filter(
    f =>
      !excludeSet.has(f.id) &&
      f.slots.includes(slot) &&
      isFoodAllowed(f, dietaryPreference, foodPreferences),
  );

  // Fallback to non-source candidates in same slot only if excludeSet removed everything
  const candidates =
    baseCandidates.length > 0
      ? baseCandidates
      : FOODS.filter(
          f =>
            f.id !== source.id &&
            f.slots.includes(slot) &&
            isFoodAllowed(f, dietaryPreference, foodPreferences),
        );

  let filtered: Food[];
  switch (goal) {
    case 'target_fit':
      filtered = candidates;
      break;
    case 'indian_alt':
      filtered = candidates.filter(f => isIndianFood(f));
      if (filtered.length === 0) filtered = candidates;
      break;
    case 'high_protein':
      filtered = candidates.filter(f => f.protein_g > source.protein_g);
      break;
    case 'lower_calorie':
      filtered = candidates.filter(f => f.calories < source.calories);
      break;
    case 'vegetarian':
      filtered = candidates.filter(f => isFoodAllowed(f, 'vegetarian', foodPreferences));
      break;
    case 'similar':
      filtered = candidates.filter(f => f.category === source.category);
      break;
  }

  const ranked = filtered.map(food => {
    const recommendedQuantity =
      hasTargets || slotCarbBudget !== null
        ? recommendSwapQuantity(
            food,
            slotCalBudget,
            slotProBudget,
            isLowProteinCap,
            slotCarbBudget,
          )
        : 1;
    const scaledCalories = Math.round(food.calories * recommendedQuantity);
    const scaledProteinG = Math.round(food.protein_g * recommendedQuantity * 10) / 10;
    const scaledCarbsG = Math.round(food.carbs_g * recommendedQuantity * 10) / 10;
    const projectedDailyCalories = Math.round(otherCal + scaledCalories);
    const projectedDailyProteinG = Math.round((otherPro + scaledProteinG) * 10) / 10;
    const projectedDailyCarbsG = Math.round((otherCarbs + scaledCarbsG) * 10) / 10;
    const withinCarbLimit =
      dailyCarbLimitG === null || projectedDailyCarbsG <= dailyCarbLimitG + 0.05;

    const calDeviation = hasTargets
      ? Math.abs(projectedDailyCalories - dailyCalTarget) / Math.max(1, dailyCalTarget)
      : Math.abs(scaledCalories - source.calories) / Math.max(1, source.calories);
    const proDeviation = hasTargets
      ? Math.abs(projectedDailyProteinG - dailyProTarget) / Math.max(1, dailyProTarget)
      : Math.abs(scaledProteinG - source.protein_g) / Math.max(1, source.protein_g);

    const fitsDailyTargets =
      withinCarbLimit &&
      (hasTargets
        ? calDeviation <= 0.1 && proDeviation <= 0.1
        : calDeviation <= 0.15);
    const isIndianComparable = isIndianFood(food) && distance(source, food) <= 3.5;

    const fitLabel =
      dailyCarbLimitG !== null && !withinCarbLimit
        ? `Exceeds ≤${dailyCarbLimitG}g keto limit (${projectedDailyCarbsG}g C)`
        : hasTargets
        ? fitsDailyTargets
          ? `Hits daily target (${projectedDailyCalories} kcal · ${Math.round(projectedDailyProteinG)}g P)`
          : `Projects ${projectedDailyCalories} kcal · ${Math.round(projectedDailyProteinG)}g P`
        : isIndianComparable
        ? 'Comparable Indian nutrition'
        : 'Macro alternative';

    const carbSortPenalty =
      dailyCarbLimitG !== null && !withinCarbLimit
        ? 40 + (projectedDailyCarbsG - dailyCarbLimitG)
        : 0;

    const sortPenalty =
      carbSortPenalty +
      (goal === 'high_protein'
        ? -scaledProteinG + calDeviation * 20
        : goal === 'lower_calorie'
        ? scaledCalories / 100 + proDeviation * 10
        : goal === 'similar'
        ? distance(source, food) + (calDeviation + proDeviation) * 2
        : goal === 'indian_alt'
        ? distance(source, food) * 0.4 + (calDeviation + proDeviation) * 4
        : (calDeviation + proDeviation) * 8 + Math.abs(recommendedQuantity - 1) * 0.15);

    return {
      option: {
        food,
        recommendedQuantity,
        scaledCalories,
        scaledProteinG,
        scaledCarbsG,
        projectedDailyCalories,
        projectedDailyProteinG,
        projectedDailyCarbsG,
        withinCarbLimit,
        fitsDailyTargets,
        isIndianComparable,
        fitLabel,
      },
      sortPenalty,
    };
  });

  return ranked
    .sort((a, b) => a.sortPenalty - b.sortPenalty)
    .slice(0, MAX_OPTIONS)
    .map(r => r.option);
}

export function getRemixOptions(
  source: Food,
  slot: MealSlot,
  goal: RemixGoal,
  dietaryPreference: string,
  foodPreferences: string[] = [],
  context?: RemixTargetContext,
): Food[] {
  return scoreAndRankRemixOptions(
    source,
    slot,
    goal,
    dietaryPreference,
    foodPreferences,
    context,
  ).map(item => item.food);
}

export interface MacroDelta {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export function macroDelta(
  current: Food,
  alternative: Food,
  currentQty = 1,
  alternativeQty = 1,
): MacroDelta {
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    calories: Math.round(alternative.calories * alternativeQty - current.calories * currentQty),
    protein_g: round(alternative.protein_g * alternativeQty - current.protein_g * currentQty),
    carbs_g: round(alternative.carbs_g * alternativeQty - current.carbs_g * currentQty),
    fat_g: round(alternative.fat_g * alternativeQty - current.fat_g * currentQty),
  };
}

export interface MealRemixNutritionMeta {
  delta: MacroDelta;
  adequacyLabel: string;
  adequacyTone: 'emerald' | 'gold' | 'amber';
  isProteinPreserved: boolean;
  isBudgetFriendly: boolean;
}

export function getMealRemixNutritionMeta(
  current: Food,
  alternative: Food,
  estimatedCostInr: number,
  dailyProteinTargetG = 120,
  currentQty = 1,
  alternativeQty = 1,
): MealRemixNutritionMeta {
  const delta = macroDelta(current, alternative, currentQty, alternativeQty);
  const altProtein = Math.round(alternative.protein_g * alternativeQty * 10) / 10;
  const isProteinPreserved =
    delta.protein_g >= -4 || altProtein >= dailyProteinTargetG * 0.18;
  const isBudgetFriendly = estimatedCostInr <= 65;

  if (delta.protein_g >= 4) {
    return {
      delta,
      adequacyLabel: `+${delta.protein_g}g protein boost`,
      adequacyTone: 'emerald',
      isProteinPreserved: true,
      isBudgetFriendly,
    };
  }
  if (!isProteinPreserved) {
    return {
      delta,
      adequacyLabel: `${delta.protein_g}g protein — pair curd/whey/dal`,
      adequacyTone: 'amber',
      isProteinPreserved: false,
      isBudgetFriendly,
    };
  }
  return {
    delta,
    adequacyLabel:
      delta.calories < 0
        ? `${Math.abs(delta.calories)} kcal lighter · adequate protein`
        : 'Macros & protein balanced',
    adequacyTone: 'gold',
    isProteinPreserved: true,
    isBudgetFriendly,
  };
}
