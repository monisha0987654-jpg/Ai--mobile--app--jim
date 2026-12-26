import type { Meal, Profile } from '@/types/database';
import { FOOD_BY_ID, type Food, type MealSlot } from '@/lib/food-catalog';
import {
  clampPortionScale,
  foodsForSlot,
  foodToMeal,
  isIndianFood,
  MAX_PORTION_SCALE,
  MEAL_CATEGORIES,
  MIN_PORTION_SCALE,
  PORTION_STEPS,
  rescaleMeal,
  sumMacros,
  type Macros,
} from '@/lib/nutrition-core';
import { resolveKetoCarbLimitG } from '@/lib/nutrition-targets';

export interface DailyMealPlanOptions {
  dietaryPreference: string;
  foodPreferences?: string[];
  dayIndex?: number;
  goal?: string;
  caloriesTarget?: number;
  proteinTargetG?: number;
  dailyCarbLimitG?: number | null;
  recentFoodIds?: string[];
  recentHistoryPenaltyMap?: Record<string, number>;
  allowPortionScaling?: boolean;
}

export interface PlannedDayResult {
  dayIndex: number;
  goal: string;
  dietaryPreference: string;
  caloriesTarget: number | null;
  proteinTargetG: number | null;
  ketoCarbLimitG: number | null;
  meals: Meal[];
  totals: Macros;
  withinCalorieTolerance: boolean;
  withinProteinTolerance: boolean;
  withinCarbTolerance: boolean;
  isKetogenicCompliant: boolean | null;
  calorieDeviationPct: number | null;
  proteinDeviationPct: number | null;
  isTargetAchievable: boolean;
  limitationNote: string | null;
}

export interface WeeklyPlanDay {
  dayNumber: number;
  dayIndex: number;
  meals: Meal[];
  breakfast: Food | null;
  lunch: Food | null;
  dinner: Food | null;
  snack: Food | null;
  breakfastQty: number;
  lunchQty: number;
  dinnerQty: number;
  snackQty: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  withinCalorieTolerance: boolean;
  withinProteinTolerance: boolean;
  withinCarbTolerance: boolean;
  ketoCarbLimitG: number | null;
  isKetogenicCompliant: boolean | null;
  limitationNote: string | null;
}

const SLOTS_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function hashFoodId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function isMuscleBuildingGoal(goal: string): boolean {
  return (
    goal === 'muscle_gain' ||
    goal === 'strength' ||
    goal === 'glute_leg_development' ||
    goal === 'athletic_performance'
  );
}

function scoreFoodForGoal(params: {
  food: Food;
  slot: MealSlot;
  slotIdx: number;
  goal: string;
  targetRatio: number | null;
  dayIndex: number;
  dailyCarbLimitG: number | null;
  recentPenaltyMap: Record<string, number>;
}): number {
  const { food, slot, slotIdx, goal, targetRatio, dayIndex, dailyCarbLimitG, recentPenaltyMap } = params;
  const pRatio = food.protein_g / Math.max(1, food.calories);
  const isFatLoss = goal === 'fat_loss';
  const isMuscle = isMuscleBuildingGoal(goal);
  const isLowProteinCap = targetRatio !== null && targetRatio < 0.038;
  const isKeto = dailyCarbLimitG !== null;

  let score = 0;

  if (isLowProteinCap && targetRatio !== null) {
    // Renal or conservative ceiling: match lower protein ratio closely and keep energy adequate
    score -= Math.abs(pRatio - targetRatio) * 560;
    if (pRatio > 0.068) score -= 28;
    if (pRatio <= 0.052) score += 12;
    score += (isKeto ? 0 : Math.min(40, food.carbs_g) * 0.25) + food.fiber_g * 0.8;
  } else if (isFatLoss) {
    // Fat loss: maximize protein density, fiber, and satiety in lean calorie brackets
    score += pRatio * 280 + food.fiber_g * 1.5;
    if (slot !== 'snack') {
      if (food.calories <= 390) score += 12;
      else if (food.calories >= 510) score -= 14;
      if (food.protein_g < 14) score -= 14;
    } else if (food.calories <= 240 && food.protein_g >= 12) {
      score += 10;
    }
    if (targetRatio !== null) {
      score -= Math.abs(pRatio - targetRatio) * 70;
    }
  } else if (isMuscle) {
    // Muscle building: calorie-sufficient mains, strong protein + glycogen carbs (or healthy fats on keto)
    if (slot !== 'snack') {
      if (food.calories >= 430) score += 16;
      else if (food.calories >= 320) score += 6;
      else score -= 15;
    } else {
      if (food.calories >= 220 && food.protein_g >= 18) score += 14;
      else if (food.calories < 160 && food.protein_g < 10) score -= 8;
    }
    score += food.protein_g * 0.65 + (isKeto ? food.fat_g * 0.55 : Math.min(70, food.carbs_g) * 0.3);
    if (targetRatio !== null) {
      score -= Math.abs(pRatio - targetRatio) * 65;
    }
  } else {
    // Body recomposition & balanced longevity: high protein + food group diversity + moderate energy
    score += food.protein_g * 0.72 + food.food_groups.length * 4.5 + food.fiber_g * 0.95;
    if (slot !== 'snack') {
      if (food.calories >= 320 && food.calories <= 500) score += 11;
      else if (food.calories < 220) score -= 8;
    }
    if (!isKeto && food.protein_g >= 18 && food.carbs_g >= 20 && food.carbs_g <= 65) {
      score += 6;
    }
    if (targetRatio !== null) {
      score -= Math.abs(pRatio - targetRatio) * 85;
    }
  }

  // Ketogenic preference: reward very low carb density and fat energy density
  if (isKeto) {
    score -= food.carbs_g * 1.5;
    score += food.fat_g * 0.45;
  }

  // Slight cultural preference tie-breaker so Indian staples stay balanced alongside international options
  if (isIndianFood(food)) score += 1.5;

  // Apply 7-day repeat penalty so consecutive days stay varied
  score -= recentPenaltyMap[food.id] ?? 0;

  // Deterministic day-index rotation among comparable goal-matched candidates
  const rotationPhase = (hashFoodId(food.id) + dayIndex * 5 + slotIdx * 7) % 6;
  score += (rotationPhase - 2.5) * 3.4;

  return score;
}

interface PortionOptResult {
  quantities: number[];
  totals: Macros;
  loss: number;
  withinCalorieTolerance: boolean;
  withinProteinTolerance: boolean;
  withinCarbTolerance: boolean;
}

function evaluateQuantitiesLoss(params: {
  foods: Food[];
  slots: MealSlot[];
  quantities: number[];
  caloriesTarget: number;
  proteinTargetG: number;
  isLowProteinCap: boolean;
  dailyCarbLimitG: number | null;
}): PortionOptResult {
  const {
    foods,
    slots,
    quantities,
    caloriesTarget,
    proteinTargetG,
    isLowProteinCap,
    dailyCarbLimitG,
  } = params;
  let cal = 0;
  let pro = 0;
  let carbs = 0;
  let fat = 0;
  let snackCal = 0;

  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    const q = quantities[i];
    const mCal = Math.round(f.calories * q);
    cal += mCal;
    pro += f.protein_g * q;
    carbs += f.carbs_g * q;
    fat += f.fat_g * q;
    if (slots[i] === 'snack') snackCal += mCal;
  }
  pro = Math.round(pro * 10) / 10;
  carbs = Math.round(carbs * 10) / 10;
  fat = Math.round(fat * 10) / 10;

  const calErr = Math.abs(cal - caloriesTarget) / Math.max(1, caloriesTarget);
  const proErr = Math.abs(pro - proteinTargetG) / Math.max(1, proteinTargetG);
  const withinCalorieTolerance = calErr <= 0.1;
  const withinProteinTolerance = proErr <= 0.1;
  const withinCarbTolerance = dailyCarbLimitG === null || carbs <= dailyCarbLimitG + 0.05;

  const outCal = calErr > 0.1 ? (calErr - 0.1) * 18 : 0;
  const outPro = proErr > 0.1 ? (proErr - 0.1) * 18 : 0;

  // Ketogenic daily carb ceiling enforcement across the entire scaled plan
  const carbExcessPenalty =
    dailyCarbLimitG !== null && carbs > dailyCarbLimitG
      ? 2.5 + ((carbs - dailyCarbLimitG) / Math.max(10, dailyCarbLimitG)) * 45
      : 0;

  // Clinical renal / conservative cap: heavily penalize exceeding target protein by >5%
  const capViolation =
    isLowProteinCap && pro > proteinTargetG * 1.05
      ? ((pro - proteinTargetG * 1.05) / Math.max(1, proteinTargetG)) * 42
      : 0;

  // Realism regularization: avoid skewed meal sizes or giant snacks when balanced portions hit targets
  const avgQ = quantities.reduce((s, q) => s + q, 0) / Math.max(1, quantities.length);
  const skewPenalty = quantities.reduce((s, q) => s + Math.abs(q - avgQ), 0) * 0.018;
  const devPenalty = quantities.reduce((s, q) => s + Math.abs(q - 1), 0) * 0.008;
  const snackHeavyPenalty =
    slots.length >= 3 && snackCal / Math.max(1, cal) > 0.34 ? 0.075 : 0;

  const loss =
    calErr * 1.15 +
    proErr * 1.15 +
    outCal +
    outPro +
    carbExcessPenalty +
    capViolation +
    skewPenalty +
    devPenalty +
    snackHeavyPenalty;

  return {
    quantities,
    totals: { calories: cal, protein_g: pro, carbs_g: carbs, fat_g: fat },
    loss,
    withinCalorieTolerance,
    withinProteinTolerance,
    withinCarbTolerance,
  };
}

function fastEstimatePortions(params: {
  foods: Food[];
  slots: MealSlot[];
  caloriesTarget: number;
  proteinTargetG: number;
  isLowProteinCap: boolean;
  dailyCarbLimitG: number | null;
}): PortionOptResult {
  const { foods, slots, caloriesTarget, proteinTargetG, isLowProteinCap, dailyCarbLimitG } = params;
  const baseCal = Math.max(
    1,
    foods.reduce((s, f) => s + f.calories, 0),
  );
  const baseCarb = Math.max(
    0.1,
    foods.reduce((s, f) => s + f.carbs_g, 0),
  );
  const calScale = caloriesTarget / baseCal;
  const carbCapScale = dailyCarbLimitG !== null ? dailyCarbLimitG / baseCarb : calScale;
  const idealScale = clampPortionScale(
    dailyCarbLimitG !== null ? Math.min(calScale, carbCapScale) : calScale,
  );
  const qs = foods.map(() => idealScale);
  let best = evaluateQuantitiesLoss({
    foods,
    slots,
    quantities: qs,
    caloriesTarget,
    proteinTargetG,
    isLowProteinCap,
    dailyCarbLimitG,
  });

  // Coordinate-descent sweeps
  for (let pass = 0; pass < 3; pass++) {
    let improved = false;
    for (let i = 0; i < foods.length; i++) {
      for (const step of PORTION_STEPS) {
        if (step === qs[i]) continue;
        const candidate = [...qs];
        candidate[i] = step;
        const res = evaluateQuantitiesLoss({
          foods,
          slots,
          quantities: candidate,
          caloriesTarget,
          proteinTargetG,
          isLowProteinCap,
          dailyCarbLimitG,
        });
        if (res.loss < best.loss - 1e-6) {
          best = res;
          qs[i] = step;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }

  return best;
}

function exactSearchPortions(params: {
  foods: Food[];
  slots: MealSlot[];
  caloriesTarget: number;
  proteinTargetG: number;
  isLowProteinCap: boolean;
  dailyCarbLimitG: number | null;
}): PortionOptResult {
  const { foods, slots, caloriesTarget, proteinTargetG, isLowProteinCap, dailyCarbLimitG } = params;
  const n = foods.length;
  if (n === 0) {
    return {
      quantities: [],
      totals: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
      loss: 999,
      withinCalorieTolerance: false,
      withinProteinTolerance: false,
      withinCarbTolerance: dailyCarbLimitG === null,
    };
  }

  // Recursive exact search over PORTION_STEPS (9^n, pruned cleanly for n <= 4)
  let best: PortionOptResult | null = null;
  const current = new Array<number>(n).fill(1);
  const maxCalCeiling = caloriesTarget * 1.45;

  const dfs = (idx: number, runningCal: number, runningCarbs: number) => {
    if (idx === n) {
      const res = evaluateQuantitiesLoss({
        foods,
        slots,
        quantities: [...current],
        caloriesTarget,
        proteinTargetG,
        isLowProteinCap,
        dailyCarbLimitG,
      });
      if (!best || res.loss < best.loss) {
        best = res;
      }
      return;
    }
    const f = foods[idx];
    for (let s = 0; s < PORTION_STEPS.length; s++) {
      const q = PORTION_STEPS[s];
      const nextCal = runningCal + f.calories * q;
      const nextCarbs = runningCarbs + f.carbs_g * q;
      if (best && best.withinCarbTolerance && dailyCarbLimitG !== null && nextCarbs > dailyCarbLimitG + 2) {
        continue;
      }
      if (best && best.withinCalorieTolerance && best.withinCarbTolerance && nextCal > maxCalCeiling) {
        break;
      }
      current[idx] = q;
      dfs(idx + 1, nextCal, nextCarbs);
    }
  };

  dfs(0, 0, 0);
  return (
    best ??
    fastEstimatePortions({
      foods,
      slots,
      caloriesTarget,
      proteinTargetG,
      isLowProteinCap,
      dailyCarbLimitG,
    })
  );
}

export function planMealsForDay(options: DailyMealPlanOptions): PlannedDayResult {
  const {
    dietaryPreference,
    foodPreferences = [],
    dayIndex = 0,
    goal = 'body_recomposition',
    caloriesTarget,
    proteinTargetG,
    dailyCarbLimitG: explicitCarbLimitG,
    recentFoodIds = [],
    recentHistoryPenaltyMap,
    allowPortionScaling = true,
  } = options;

  const dailyCarbLimitG =
    explicitCarbLimitG !== undefined
      ? explicitCarbLimitG
      : resolveKetoCarbLimitG(dietaryPreference, foodPreferences);

  const hasTargets =
    typeof caloriesTarget === 'number' &&
    Number.isFinite(caloriesTarget) &&
    caloriesTarget > 0 &&
    typeof proteinTargetG === 'number' &&
    Number.isFinite(proteinTargetG) &&
    proteinTargetG > 0;

  const targetRatio = hasTargets ? proteinTargetG / Math.max(1, caloriesTarget) : null;
  const isLowProteinCap = targetRatio !== null && targetRatio < 0.038;

  const penaltyMap: Record<string, number> = { ...(recentHistoryPenaltyMap ?? {}) };
  for (const id of recentFoodIds) {
    if (!(id in penaltyMap)) penaltyMap[id] = 42;
  }

  // 1. Strict allergen + diet filtering per slot
  const rankedBySlot = SLOTS_ORDER.map((slot, slotIdx) => {
    const allowed = foodsForSlot(slot, dietaryPreference, foodPreferences);
    const scored = allowed
      .map(food => ({
        food,
        score: scoreFoodForGoal({
          food,
          slot,
          slotIdx,
          goal,
          targetRatio,
          dayIndex,
          dailyCarbLimitG,
          recentPenaltyMap: penaltyMap,
        }),
      }))
      .sort((a, b) => b.score - a.score);
    return { slot, scored };
  });

  const activeSlots = rankedBySlot.filter(entry => entry.scored.length > 0);
  if (activeSlots.length === 0) {
    return {
      dayIndex,
      goal,
      dietaryPreference,
      caloriesTarget: hasTargets ? caloriesTarget : null,
      proteinTargetG: hasTargets ? proteinTargetG : null,
      ketoCarbLimitG: dailyCarbLimitG,
      meals: [],
      totals: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
      withinCalorieTolerance: false,
      withinProteinTolerance: false,
      withinCarbTolerance: dailyCarbLimitG === null,
      isKetogenicCompliant: dailyCarbLimitG !== null ? false : null,
      calorieDeviationPct: null,
      proteinDeviationPct: null,
      isTargetAchievable: false,
      limitationNote:
        'No verified catalog foods match all active dietary and allergen exclusions without violating safety constraints.',
    };
  }

  // 2. Build non-duplicate food combinations across active slots
  const buildUniqueCombos = (maxPerSlot: number): Array<{ foods: Food[]; slots: MealSlot[]; baseScore: number }> => {
    const pools = activeSlots.map(s => ({
      slot: s.slot,
      items: s.scored.slice(0, maxPerSlot),
    }));
    const combos: Array<{ foods: Food[]; slots: MealSlot[]; baseScore: number }> = [];
    const chosenIds = new Set<string>();
    const chosenFoods: Food[] = [];
    const chosenSlots: MealSlot[] = [];

    const walk = (idx: number, accScore: number) => {
      if (combos.length >= 260) return;
      if (idx === pools.length) {
        combos.push({
          foods: [...chosenFoods],
          slots: [...chosenSlots],
          baseScore: accScore,
        });
        return;
      }
      const { slot, items } = pools[idx];
      for (let i = 0; i < items.length; i++) {
        const candidate = items[i];
        if (chosenIds.has(candidate.food.id)) continue;
        chosenIds.add(candidate.food.id);
        chosenFoods.push(candidate.food);
        chosenSlots.push(slot);
        walk(idx + 1, accScore + candidate.score);
        chosenSlots.pop();
        chosenFoods.pop();
        chosenIds.delete(candidate.food.id);
      }
    };

    walk(0, 0);
    return combos;
  };

  let combos = buildUniqueCombos(dailyCarbLimitG !== null ? 6 : 4);
  if (combos.length === 0) {
    combos = buildUniqueCombos(8);
  }
  if (combos.length === 0) {
    // Extreme restriction edge case where only 1 unique food spans multiple slots: pick unique foods greedily
    const used = new Set<string>();
    const greedyFoods: Food[] = [];
    const greedySlots: MealSlot[] = [];
    for (const s of activeSlots) {
      const next = s.scored.find(item => !used.has(item.food.id));
      if (next) {
        used.add(next.food.id);
        greedyFoods.push(next.food);
        greedySlots.push(s.slot);
      }
    }
    if (greedyFoods.length > 0) {
      combos = [{ foods: greedyFoods, slots: greedySlots, baseScore: 0 }];
    }
  }

  let selectedFoods: Food[] = combos[0]?.foods ?? [];
  let selectedSlots: MealSlot[] = combos[0]?.slots ?? [];
  let selectedQuantities: number[] = selectedFoods.map(() => 1);
  let withinCalorieTolerance = true;
  let withinProteinTolerance = true;
  let withinCarbTolerance = dailyCarbLimitG === null;

  if (hasTargets && allowPortionScaling && combos.length > 0) {
    // Pass 1: fast heuristic evaluation on all candidate combos
    const prelim = combos
      .map(combo => {
        const est = fastEstimatePortions({
          foods: combo.foods,
          slots: combo.slots,
          caloriesTarget,
          proteinTargetG,
          isLowProteinCap,
          dailyCarbLimitG,
        });
        const goalTieBreak = -combo.baseScore * 0.0025;
        return {
          combo,
          est,
          rankScore: est.loss + goalTieBreak,
        };
      })
      .sort((a, b) => a.rankScore - b.rankScore);

    // Pass 2: exact optimization on top 4 distinct combinations
    const finalists = prelim.slice(0, 4);
    let bestFinal: {
      combo: (typeof combos)[number];
      opt: PortionOptResult;
      totalScore: number;
    } | null = null;

    for (const f of finalists) {
      const opt = exactSearchPortions({
        foods: f.combo.foods,
        slots: f.combo.slots,
        caloriesTarget,
        proteinTargetG,
        isLowProteinCap,
        dailyCarbLimitG,
      });
      const totalScore = opt.loss - f.combo.baseScore * 0.002;
      if (!bestFinal || totalScore < bestFinal.totalScore) {
        bestFinal = { combo: f.combo, opt, totalScore };
      }
    }

    if (bestFinal) {
      selectedFoods = bestFinal.combo.foods;
      selectedSlots = bestFinal.combo.slots;
      selectedQuantities = bestFinal.opt.quantities;
      withinCalorieTolerance = bestFinal.opt.withinCalorieTolerance;
      withinProteinTolerance = bestFinal.opt.withinProteinTolerance;
      withinCarbTolerance = bestFinal.opt.withinCarbTolerance;

      // If top-4 slots still missed ±10% tolerance or keto daily carb cap, widen slot depth once
      if (!withinCalorieTolerance || !withinProteinTolerance || !withinCarbTolerance) {
        const wider = buildUniqueCombos(8).slice(0, 140);
        for (const wc of wider) {
          const est = fastEstimatePortions({
            foods: wc.foods,
            slots: wc.slots,
            caloriesTarget,
            proteinTargetG,
            isLowProteinCap,
            dailyCarbLimitG,
          });
          if (est.loss - wc.baseScore * 0.002 < bestFinal.totalScore) {
            const exactWider = exactSearchPortions({
              foods: wc.foods,
              slots: wc.slots,
              caloriesTarget,
              proteinTargetG,
              isLowProteinCap,
              dailyCarbLimitG,
            });
            const scoreWider = exactWider.loss - wc.baseScore * 0.002;
            if (scoreWider < bestFinal.totalScore) {
              bestFinal = { combo: wc, opt: exactWider, totalScore: scoreWider };
            }
          }
        }
        selectedFoods = bestFinal.combo.foods;
        selectedSlots = bestFinal.combo.slots;
        selectedQuantities = bestFinal.opt.quantities;
        withinCalorieTolerance = bestFinal.opt.withinCalorieTolerance;
        withinProteinTolerance = bestFinal.opt.withinProteinTolerance;
        withinCarbTolerance = bestFinal.opt.withinCarbTolerance;
      }
    }
  } else if (combos.length > 0) {
    // No explicit calorie/protein targets: pick top goal-aligned combo (while keeping keto carbs under cap if possible)
    const sorted = [...combos].sort((a, b) => {
      if (dailyCarbLimitG !== null) {
        const aCarbs = a.foods.reduce((s, f) => s + f.carbs_g, 0);
        const bCarbs = b.foods.reduce((s, f) => s + f.carbs_g, 0);
        const aOver = aCarbs > dailyCarbLimitG ? 1 : 0;
        const bOver = bCarbs > dailyCarbLimitG ? 1 : 0;
        if (aOver !== bOver) return aOver - bOver;
      }
      return b.baseScore - a.baseScore;
    });
    const top = sorted[0];
    selectedFoods = top.foods;
    selectedSlots = top.slots;
    selectedQuantities = top.foods.map(() => 1);
  }

  // Order cleanly breakfast -> lunch -> snack -> dinner
  const slotSortWeight: Record<MealSlot, number> = {
    breakfast: 0,
    lunch: 1,
    snack: 2,
    dinner: 3,
  };
  const meals = selectedFoods
    .map((food, idx) => ({
      slot: selectedSlots[idx],
      meal: foodToMeal(food, selectedSlots[idx], selectedQuantities[idx] ?? 1),
    }))
    .sort((a, b) => (slotSortWeight[a.slot] ?? 9) - (slotSortWeight[b.slot] ?? 9))
    .map(entry => entry.meal);

  const totals = sumMacros(meals);
  const calorieDeviationPct = hasTargets
    ? Math.round(((totals.calories - caloriesTarget) / caloriesTarget) * 1000) / 10
    : null;
  const proteinDeviationPct = hasTargets
    ? Math.round(((totals.protein_g - proteinTargetG) / proteinTargetG) * 1000) / 10
    : null;

  if (hasTargets) {
    withinCalorieTolerance = Math.abs(totals.calories - caloriesTarget) <= caloriesTarget * 0.1;
    withinProteinTolerance = Math.abs(totals.protein_g - proteinTargetG) <= proteinTargetG * 0.1;
  }
  withinCarbTolerance = dailyCarbLimitG === null || totals.carbs_g <= dailyCarbLimitG + 0.05;
  const isKetogenicCompliant =
    dailyCarbLimitG !== null ? meals.length > 0 && withinCarbTolerance : null;

  const missingSlotCount = SLOTS_ORDER.length - meals.length;
  const isTargetAchievable = hasTargets
    ? withinCalorieTolerance &&
      withinProteinTolerance &&
      withinCarbTolerance &&
      missingSlotCount === 0
    : withinCarbTolerance && missingSlotCount === 0;

  let limitationNote: string | null = null;
  if (dailyCarbLimitG !== null && !withinCarbTolerance) {
    limitationNote = `Catalog limitation: minimum scaled keto meals reach ${totals.carbs_g}g carbs (${totals.calories} kcal · ${totals.protein_g}g P), exceeding your ≤${dailyCarbLimitG}g ketogenic limit — this menu cannot maintain ketosis without custom low-carb staples.`;
  } else if (
    hasTargets &&
    (!withinCalorieTolerance || !withinProteinTolerance || missingSlotCount > 0)
  ) {
    const calDiffLabel =
      calorieDeviationPct !== null
        ? `${calorieDeviationPct > 0 ? '+' : ''}${calorieDeviationPct}%`
        : '';
    const proDiffLabel =
      proteinDeviationPct !== null
        ? `${proteinDeviationPct > 0 ? '+' : ''}${proteinDeviationPct}%`
        : '';
    const ketoClause =
      dailyCarbLimitG !== null
        ? ` while holding ketogenic carbs at ${totals.carbs_g}g (≤${dailyCarbLimitG}g ceiling)`
        : '';
    limitationNote = `Available verified catalog foods under current diet/allergen filters reach ${totals.calories} kcal (${calDiffLabel}) and ${totals.protein_g}g protein (${proDiffLabel}) within realistic ${MIN_PORTION_SCALE}×–${MAX_PORTION_SCALE}× portions${ketoClause}.`;
  }

  return {
    dayIndex,
    goal,
    dietaryPreference,
    caloriesTarget: hasTargets ? caloriesTarget : null,
    proteinTargetG: hasTargets ? proteinTargetG : null,
    ketoCarbLimitG: dailyCarbLimitG,
    meals,
    totals,
    withinCalorieTolerance,
    withinProteinTolerance,
    withinCarbTolerance,
    isKetogenicCompliant,
    calorieDeviationPct,
    proteinDeviationPct,
    isTargetAchievable,
    limitationNote,
  };
}

export function buildWeeklyMealPlanDays(params: {
  dietaryPreference: string;
  foodPreferences?: string[];
  goal: string;
  caloriesTarget: number;
  proteinTargetG: number;
  dailyCarbLimitG?: number | null;
  baseDayIndex?: number;
  todayMeals?: Meal[];
}): WeeklyPlanDay[] {
  const {
    dietaryPreference,
    foodPreferences = [],
    goal,
    caloriesTarget,
    proteinTargetG,
    dailyCarbLimitG,
    baseDayIndex = 0,
    todayMeals = [],
  } = params;

  const historyByDayOffset: string[][] = [
    todayMeals.map(m => m.food_id).filter((id): id is string => Boolean(id)),
  ];

  const days: WeeklyPlanDay[] = [];

  for (let dayNum = 2; dayNum <= 7; dayNum++) {
    const offset = dayNum - 1;
    const dayIndex = baseDayIndex + offset;

    // Penalize dishes used in the last 3 days (strongest for yesterday, fading across the week)
    const penaltyMap: Record<string, number> = {};
    for (let lookback = 1; lookback <= Math.min(3, historyByDayOffset.length); lookback++) {
      const priorIds = historyByDayOffset[historyByDayOffset.length - lookback] ?? [];
      const weight = lookback === 1 ? 52 : lookback === 2 ? 32 : 16;
      for (const id of priorIds) {
        penaltyMap[id] = Math.max(penaltyMap[id] ?? 0, weight);
      }
    }

    const plan = planMealsForDay({
      dietaryPreference,
      foodPreferences,
      dayIndex,
      goal,
      caloriesTarget,
      proteinTargetG,
      dailyCarbLimitG,
      recentHistoryPenaltyMap: penaltyMap,
    });

    historyByDayOffset.push(
      plan.meals.map(m => m.food_id).filter((id): id is string => Boolean(id)),
    );

    const findSlotMeal = (slot: MealSlot) => plan.meals.find(m => m.meal_type === slot);
    const bfMeal = findSlotMeal('breakfast');
    const lnMeal = findSlotMeal('lunch');
    const dnMeal = findSlotMeal('dinner');
    const snMeal = findSlotMeal('snack');

    days.push({
      dayNumber: dayNum,
      dayIndex,
      meals: plan.meals,
      breakfast: bfMeal?.food_id ? FOOD_BY_ID[bfMeal.food_id] ?? null : null,
      lunch: lnMeal?.food_id ? FOOD_BY_ID[lnMeal.food_id] ?? null : null,
      dinner: dnMeal?.food_id ? FOOD_BY_ID[dnMeal.food_id] ?? null : null,
      snack: snMeal?.food_id ? FOOD_BY_ID[snMeal.food_id] ?? null : null,
      breakfastQty: bfMeal?.quantity ?? 1,
      lunchQty: lnMeal?.quantity ?? 1,
      dinnerQty: dnMeal?.quantity ?? 1,
      snackQty: snMeal?.quantity ?? 1,
      calories: plan.totals.calories,
      proteinG: Math.round(plan.totals.protein_g),
      carbsG: Math.round(plan.totals.carbs_g),
      fatG: Math.round(plan.totals.fat_g),
      withinCalorieTolerance: plan.withinCalorieTolerance,
      withinProteinTolerance: plan.withinProteinTolerance,
      withinCarbTolerance: plan.withinCarbTolerance,
      ketoCarbLimitG: plan.ketoCarbLimitG,
      isKetogenicCompliant: plan.isKetogenicCompliant,
      limitationNote: plan.limitationNote,
    });
  }

  return days;
}

/**
 * Recalculates uncompleted catalog meal portions (0.5x–2.5x) when profile weight
 * or daily calorie/protein/carb targets change, while keeping already-logged or custom meals intact.
 */
export function reoptimizeMealPortionsForTargets(params: {
  meals: Meal[];
  caloriesTarget: number;
  proteinTargetG: number;
  dailyCarbLimitG?: number | null;
  profile?: Pick<Profile, 'goal' | 'dietary_preference' | 'food_preferences' | 'keto_carb_limit_g'>;
  dayIndex?: number;
  isLowProteinCap?: boolean;
}): Meal[] {
  const { meals, caloriesTarget, proteinTargetG, isLowProteinCap = false } = params;
  if (meals.length === 0) return meals;

  const effectiveCarbLimit =
    params.dailyCarbLimitG !== undefined
      ? params.dailyCarbLimitG
      : params.profile
      ? resolveKetoCarbLimitG(
          params.profile.dietary_preference,
          params.profile.food_preferences ?? [],
          params.profile.keto_carb_limit_g ?? null,
        )
      : null;

  const fixedIndices = new Set<number>();
  const editableIndices: number[] = [];
  const editableFoods: Food[] = [];
  const editableSlots: MealSlot[] = [];

  meals.forEach((meal, idx) => {
    const food = meal.food_id ? FOOD_BY_ID[meal.food_id] : undefined;
    const isCatalogMeal = Boolean(food) && meal.nutrition_source !== 'ai_photo_estimate' && meal.nutrition_source !== 'manual_entry';
    if (meal.completed || !isCatalogMeal || !food) {
      fixedIndices.add(idx);
    } else {
      editableIndices.push(idx);
      editableFoods.push(food);
      const slot = MEAL_CATEGORIES.some(c => c.key === meal.meal_type)
        ? (meal.meal_type as MealSlot)
        : 'lunch';
      editableSlots.push(slot);
    }
  });

  if (editableIndices.length === 0) return meals;

  const fixedTotals = sumMacros(meals.filter((_, idx) => fixedIndices.has(idx)));
  const remainingCal = Math.max(250, caloriesTarget - fixedTotals.calories);
  const remainingPro = Math.max(15, proteinTargetG - fixedTotals.protein_g);
  const remainingCarbLimit =
    effectiveCarbLimit !== null ? Math.max(0, effectiveCarbLimit - fixedTotals.carbs_g) : null;

  const opt =
    editableFoods.length <= 4
      ? exactSearchPortions({
          foods: editableFoods,
          slots: editableSlots,
          caloriesTarget: remainingCal,
          proteinTargetG: remainingPro,
          isLowProteinCap,
          dailyCarbLimitG: remainingCarbLimit,
        })
      : fastEstimatePortions({
          foods: editableFoods,
          slots: editableSlots,
          caloriesTarget: remainingCal,
          proteinTargetG: remainingPro,
          isLowProteinCap,
          dailyCarbLimitG: remainingCarbLimit,
        });

  const nextMeals = meals.map(m => ({ ...m }));
  editableIndices.forEach((mealIdx, pos) => {
    nextMeals[mealIdx] = rescaleMeal(nextMeals[mealIdx], opt.quantities[pos] ?? 1);
  });

  return nextMeals;
}

