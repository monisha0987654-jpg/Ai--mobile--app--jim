import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { Meal, NutritionLog, Profile } from '@/types/database';
import {
  FEATURED_DISCOVERY_IDS,
  FOOD_BY_ID,
  FOOD_CATEGORIES,
  FOODS,
  type Food,
  type MealSlot,
} from '@/lib/food-catalog';
import {
  completedMacros,
  foodToMeal,
  foodsForSlot,
  formatVolume,
  formatWeight,
  isFoodAllowed,
  MEAL_CATEGORIES,
  rescaleMeal,
  sumMacros,
  type UnitSystem,
} from '@/lib/nutrition-data';
import { getRemixOptions, macroDelta, REMIX_GOALS, type RemixGoal } from '@/lib/meal-remix';
import {
  buildManualMeal,
  EMPTY_MANUAL_ENTRY,
  type ManualEntryInput,
} from '@/lib/snap-track';
import { getGreeting } from '@/lib/workout-utils';
import {
  getFoodImage,
  getFoodRecipeDetails,
  getGoalMealTip,
} from '@/lib/fuel-recipes';
import { FREE_TIER_LIMITS } from '@/lib/storage';
import heroSpreadImg from '@/assets/images/fuel_healthy_spread_1795366134197.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import {
  FuelMealDetailModal,
  type FuelDetailTarget,
} from '@/components/FuelMealDetailModal';
import { SmartPlatePanel } from '@/components/SmartPlatePanel';

interface FuelViewProps {
  profile: Profile;
  nutritionLog: NutritionLog;
  isProUnlocked: boolean;
  onOpenPaywall: (reason: string) => void;
  onUpdateNutrition: (nextLog: NutritionLog) => void;
  onLogAnalyzedMeal?: (slot: MealSlot, meal: Meal) => boolean;
}

type DiscoveryFilter =
  | 'all'
  | 'high_protein'
  | 'fat_loss'
  | 'muscle_building'
  | 'vegetarian'
  | 'non_vegetarian'
  | 'quick'
  | 'indian'
  | 'shakes';

type ShakeBarTab = 'all' | 'shakes' | 'smoothies';

const DISCOVERY_FILTERS: { key: DiscoveryFilter; label: string }[] = [
  { key: 'all', label: 'Explore All' },
  { key: 'high_protein', label: 'High Protein' },
  { key: 'fat_loss', label: 'Weight Loss' },
  { key: 'muscle_building', label: 'Muscle Building' },
  { key: 'indian', label: 'Healthy Indian' },
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'non_vegetarian', label: 'Non-Vegetarian' },
  { key: 'quick', label: 'Quick Meals' },
  { key: 'shakes', label: 'Protein Shakes' },
];

export const FuelView: React.FC<FuelViewProps> = ({
  profile,
  nutritionLog,
  isProUnlocked,
  onOpenPaywall,
  onUpdateNutrition,
  onLogAnalyzedMeal,
}) => {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [discoveryFilter, setDiscoveryFilter] = useState<DiscoveryFilter>('all');
  const [discoverySearch, setDiscoverySearch] = useState('');
  const [showAllDiscovery, setShowAllDiscovery] = useState(false);
  const [shakeBarTab, setShakeBarTab] = useState<ShakeBarTab>('all');

  // Smart Plate AI modal & live camera trigger state
  const [showSmartPlate, setShowSmartPlate] = useState(false);
  const [smartPlateAutoCamera, setSmartPlateAutoCamera] = useState(false);

  // Detail modal state (can open a catalog Food or a Meal from today's plan)
  const [detailTarget, setDetailTarget] = useState<FuelDetailTarget | null>(null);
  const [detailSlot, setDetailSlot] = useState<MealSlot>('lunch');
  const [detailPortion, setDetailPortion] = useState<number>(1);

  // Remix modal state
  const [remixSlotIdx, setRemixSlotIdx] = useState<number | null>(null);
  const [remixGoal, setRemixGoal] = useState<RemixGoal>('high_protein');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Manual entry modal state
  const [manualSlotIdx, setManualSlotIdx] = useState<number | null>(null);
  const [manualForm, setManualForm] = useState<ManualEntryInput>(EMPTY_MANUAL_ENTRY);
  const [manualError, setManualError] = useState<string | null>(null);

  const completed = useMemo(() => completedMacros(nutritionLog.meals), [nutritionLog.meals]);
  const planned = useMemo(() => sumMacros(nutritionLog.meals), [nutritionLog.meals]);
  const loggedMealCount = useMemo(
    () => nutritionLog.meals.filter(m => m.completed).length,
    [nutritionLog.meals],
  );

  // Present meal slots cleanly in culinary order: Breakfast -> Lunch -> Dinner -> Snacks
  const orderedMealEntries = useMemo(() => {
    const slotOrder: Record<string, number> = {
      breakfast: 0,
      lunch: 1,
      dinner: 2,
      snack: 3,
    };
    return nutritionLog.meals
      .map((meal, originalIdx) => ({ meal, originalIdx }))
      .sort((a, b) => (slotOrder[a.meal.meal_type] ?? 9) - (slotOrder[b.meal.meal_type] ?? 9));
  }, [nutritionLog.meals]);

  // Derive realistic carb & fat targets from the user's real calorie & protein targets
  const proteinCals = nutritionLog.protein_target_g * 4;
  const remainingTargetCals = Math.max(400, nutritionLog.calories_target - proteinCals);
  const carbTargetG = Math.round((remainingTargetCals * 0.6) / 4);
  const fatTargetG = Math.round((remainingTargetCals * 0.4) / 9);

  const calPct = Math.min(
    100,
    Math.round((completed.calories / Math.max(1, nutritionLog.calories_target)) * 100),
  );
  const proPct = Math.min(
    100,
    Math.round((completed.protein_g / Math.max(1, nutritionLog.protein_target_g)) * 100),
  );
  const carbPct = Math.min(100, Math.round((completed.carbs_g / Math.max(1, carbTargetG)) * 100));
  const fatPct = Math.min(100, Math.round((completed.fat_g / Math.max(1, fatTargetG)) * 100));
  const waterPct = Math.min(
    100,
    Math.round((nutritionLog.water_consumed_ml / Math.max(1, nutritionLog.water_target_ml)) * 100),
  );

  const caloriesRemaining = Math.max(0, Math.round(nutritionLog.calories_target - completed.calories));
  const proteinRemaining = Math.max(0, Math.round(nutritionLog.protein_target_g - completed.protein_g));

  // Hydration glass indicators (8 segments representing target hydration)
  const totalGlasses = 8;
  const filledGlasses = Math.min(
    totalGlasses,
    Math.round((nutritionLog.water_consumed_ml / Math.max(1, nutritionLog.water_target_ml)) * totalGlasses),
  );

  const toggleMealCompleted = (idx: number) => {
    const target = nutritionLog.meals[idx];
    if (
      target &&
      !target.completed &&
      !isProUnlocked &&
      loggedMealCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
    ) {
      onOpenPaywall(
        `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro for unlimited daily meal & macro tracking.`,
      );
      return;
    }
    const nextMeals = nutritionLog.meals.map((meal, i) =>
      i === idx ? { ...meal, completed: !meal.completed } : meal,
    );
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
  };

  const changeMealPortion = (idx: number, delta: number) => {
    const meal = nutritionLog.meals[idx];
    if (!meal) return;
    const nextQty = Math.min(3, Math.max(0.5, Math.round(((meal.quantity ?? 1) + delta) * 2) / 2));
    const updated = rescaleMeal(meal, nextQty);
    const nextMeals = nutritionLog.meals.map((m, i) => (i === idx ? updated : m));
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
  };

  const addWater = (ml: number) => {
    onUpdateNutrition({
      ...nutritionLog,
      water_consumed_ml: Math.max(0, nutritionLog.water_consumed_ml + ml),
    });
  };

  const replaceMealWithFood = (slot: MealSlot, food: Food, quantity = 1, markCompleted = false) => {
    const existingIdx = nutritionLog.meals.findIndex(m => m.meal_type === slot);
    const wasAlreadyCompleted = existingIdx >= 0 && Boolean(nutritionLog.meals[existingIdx]?.completed);
    if (
      markCompleted &&
      !wasAlreadyCompleted &&
      !isProUnlocked &&
      loggedMealCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
    ) {
      onOpenPaywall(
        `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro to log all daily meals.`,
      );
      return false;
    }
    const nextMeal = { ...foodToMeal(food, slot, quantity), completed: markCompleted };
    const nextMeals =
      existingIdx >= 0
        ? nutritionLog.meals.map((m, i) => (i === existingIdx ? nextMeal : m))
        : [...nutritionLog.meals, nextMeal];
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    return true;
  };

  const replaceSlotIndexWithFood = (idx: number, food: Food) => {
    const slot = (nutritionLog.meals[idx]?.meal_type as MealSlot) ?? 'lunch';
    const nextMeal = foodToMeal(food, slot, 1);
    const nextMeals = nutritionLog.meals.map((m, i) => (i === idx ? nextMeal : m));
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    setRemixSlotIdx(null);
    setCatalogSearch('');
    setSelectedCategory(null);
  };

  const submitManualMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualSlotIdx === null) return;
    const slot = (nutritionLog.meals[manualSlotIdx]?.meal_type as MealSlot) ?? 'snack';
    const result = buildManualMeal(manualForm, slot);
    if ('error' in result) {
      setManualError(result.error);
      return;
    }
    const nextMeals = nutritionLog.meals.map((m, i) =>
      i === manualSlotIdx ? result.meal : m,
    );
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    setManualSlotIdx(null);
    setManualForm(EMPTY_MANUAL_ENTRY);
    setManualError(null);
  };

  const handleSmartPlateLog = (slot: MealSlot, meal: Meal): boolean => {
    if (onLogAnalyzedMeal) {
      return onLogAnalyzedMeal(slot, meal);
    }
    const existingIdx = nutritionLog.meals.findIndex(m => m.meal_type === slot);
    const replacingLogged = existingIdx >= 0 && Boolean(nutritionLog.meals[existingIdx]?.completed);
    if (
      meal.completed &&
      !replacingLogged &&
      !isProUnlocked &&
      loggedMealCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
    ) {
      onOpenPaywall(
        `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro for unlimited daily Smart Plate logs.`,
      );
      return false;
    }
    const nextMeals =
      existingIdx >= 0
        ? nutritionLog.meals.map((m, i) => (i === existingIdx ? meal : m))
        : [...nutritionLog.meals, meal];
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    return true;
  };

  const openSmartPlate = (autoCamera: boolean) => {
    setSmartPlateAutoCamera(autoCamera);
    setShowSmartPlate(true);
  };

  // Discovery filtered list — uses curated non-repeating featured spread when exploring all
  const allFilteredDiscovery = useMemo(() => {
    const term = discoverySearch.trim().toLowerCase();
    if (discoveryFilter === 'all' && !term) {
      const featuredSet = new Set(FEATURED_DISCOVERY_IDS);
      const featured = FEATURED_DISCOVERY_IDS.map(id => FOOD_BY_ID[id]).filter(
        (f): f is Food => Boolean(f),
      );
      const remaining = FOODS.filter(f => !featuredSet.has(f.id));
      return [...featured, ...remaining];
    }

    return FOODS.filter(food => {
      if (
        term &&
        !food.name.toLowerCase().includes(term) &&
        !food.description.toLowerCase().includes(term)
      ) {
        return false;
      }
      const recipe = getFoodRecipeDetails(food);
      switch (discoveryFilter) {
        case 'high_protein':
          return food.protein_g >= 24;
        case 'fat_loss':
          return food.calories <= 360;
        case 'muscle_building':
          return food.calories >= 420 && food.protein_g >= 24;
        case 'vegetarian':
          return food.vegetarian;
        case 'non_vegetarian':
          return !food.vegetarian;
        case 'quick':
          return recipe.prepTimeMin <= 12;
        case 'indian':
          return food.category === 'indian_breakfast' || food.category === 'indian_meals';
        case 'shakes':
          return food.category === 'protein_shakes' || food.category === 'fruits_smoothies';
        default:
          return true;
      }
    });
  }, [discoveryFilter, discoverySearch]);

  const discoveryFoods = useMemo(
    () => (showAllDiscovery ? allFilteredDiscovery : allFilteredDiscovery.slice(0, 12)),
    [allFilteredDiscovery, showAllDiscovery],
  );

  // AI meal recommendations matched to goal + dietary preference, guaranteed unique photos
  const aiRecommendedFoods = useMemo(() => {
    const ranked = FOODS.filter(f =>
      isFoodAllowed(f, profile.dietary_preference, profile.food_preferences),
    ).sort((a, b) => {
      if (profile.goal === 'fat_loss') {
        return b.protein_g / b.calories - a.protein_g / a.calories;
      }
      return b.protein_g - a.protein_g;
    });

    const unique: Food[] = [];
    const usedImgs = new Set<string>();
    for (const food of ranked) {
      const img = getFoodImage(food);
      if (usedImgs.has(img)) continue;
      usedImgs.add(img);
      unique.push(food);
      if (unique.length === 3) break;
    }
    return unique;
  }, [profile.dietary_preference, profile.food_preferences, profile.goal]);

  // Protein shake & smoothie showcase — prioritizes key requested shakes & smoothies first
  const shakesAndSmoothies = useMemo(() => {
    const priorityOrder = [
      'chocolate-whey-milk',
      'strawberry-smoothie',
      'protein-smoothie',
      'mango-protein-shake',
      'berry-smoothie',
      'green-smoothie',
      'whey-shake',
      'plant-protein-shake',
      'acai-bowl',
      'fruit-bowl',
    ];
    const items = FOODS.filter(
      f => f.category === 'protein_shakes' || f.category === 'fruits_smoothies',
    ).sort((a, b) => {
      const ia = priorityOrder.indexOf(a.id);
      const ib = priorityOrder.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    if (shakeBarTab === 'shakes') {
      return items.filter(
        f =>
          f.category === 'protein_shakes' ||
          f.id === 'protein-smoothie' ||
          f.id === 'strawberry-smoothie',
      );
    }
    if (shakeBarTab === 'smoothies') {
      return items.filter(f => f.category === 'fruits_smoothies');
    }
    return items;
  }, [shakeBarTab]);

  // Remix modal computation
  const activeRemixMeal = remixSlotIdx !== null ? nutritionLog.meals[remixSlotIdx] : null;
  const activeSourceFood = activeRemixMeal?.food_id ? FOOD_BY_ID[activeRemixMeal.food_id] : undefined;
  const activeSlot = (activeRemixMeal?.meal_type as MealSlot) ?? 'lunch';

  const smartRemixOptions = activeSourceFood
    ? getRemixOptions(
        activeSourceFood,
        activeSlot,
        remixGoal,
        profile.dietary_preference,
        profile.food_preferences,
      )
    : [];

  const catalogOptions = foodsForSlot(
    activeSlot,
    profile.dietary_preference,
    profile.food_preferences,
    catalogSearch,
    selectedCategory,
  );

  const openFoodDetail = (food: Food) => {
    setDetailSlot(food.slots[0] ?? 'lunch');
    setDetailPortion(1);
    setDetailTarget({ kind: 'food', food });
  };

  const openMealDetail = (meal: Meal, slotIdx: number) => {
    setDetailSlot((meal.meal_type as MealSlot) ?? 'lunch');
    setDetailPortion(meal.quantity ?? 1);
    setDetailTarget({ kind: 'meal', meal, slotIdx });
  };

  const firstName = profile.name?.split(' ')[0] ?? 'Athlete';

  return (
    <div className="space-y-12">
      {/* 1. Editorial Culinary Hero */}
      <section className="phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[320px] w-full sm:min-h-[380px]">
          <MediaFrame
            src={heroSpreadImg}
            alt="Fresh high-protein grilled chicken quinoa bowl, avocado, sweet potatoes, and berry smoothie"
            className="absolute inset-0 h-full w-full"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/85 to-[#09090B]/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/30 to-transparent"
          />

          <div className="relative z-10 flex min-h-[320px] flex-col justify-end p-6 sm:min-h-[380px] sm:flex-row sm:items-end sm:justify-between sm:p-10">
            <div className="max-w-2xl space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#F43F8E]">
                <span>
                  {getGreeting()}, {firstName} · {profile.goal.replace('_', ' ')} fuel ·{' '}
                  <span className="capitalize">{profile.dietary_preference.replace('_', ' ')}</span>
                </span>
                {!isProUnlocked && (
                  <span className="font-mono-tabular text-[#D1D5DB]">
                    · {loggedMealCount}/{FREE_TIER_LIMITS.maxDailyMealsLogged} free meals logged
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#FAF8F5] sm:text-5xl">
                Fuel Your Transformation
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#D1D5DB]">
                {getGoalMealTip(profile.goal)} Planned daily menu:{' '}
                <span className="font-mono-tabular font-semibold text-white">
                  {Math.round(planned.calories)} kcal
                </span>{' '}
                ·{' '}
                <span className="font-mono-tabular font-semibold text-[#34D399]">
                  {Math.round(planned.protein_g)}g protein
                </span>
                .
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5 self-start sm:mt-0 sm:self-end">
              <button
                type="button"
                onClick={() => openSmartPlate(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-4 py-2 text-xs font-bold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/30 transition hover:brightness-110"
              >
                <Camera className="h-4 w-4" />
                <span>Smart Plate AI</span>
              </button>

              <div className="flex shrink-0 rounded-xl border border-white/15 bg-[#0E0F13]/90 p-1 backdrop-blur-md">
                {(['metric', 'imperial'] as const).map(sys => (
                  <button
                    key={sys}
                    type="button"
                    onClick={() => setUnitSystem(sys)}
                    className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-bold capitalize whitespace-nowrap transition ${
                      unitSystem === sys
                        ? 'bg-[#E11D74] text-white'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {sys}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Nutrition Tracking & Hydration Visual Summary */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {/* Calories Ring & Daily Goal */}
          <div className="phoenix-surface flex items-center justify-between gap-4 rounded-2xl p-5 sm:p-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF]">
                <Flame className="h-3.5 w-3.5 text-[#F43F8E]" />
                <span>Daily Energy Target</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-3xl font-extrabold text-[#FAF8F5]">
                  {Math.round(completed.calories)}
                </span>
                <span className="font-mono-tabular text-xs text-[#6B7280]">
                  / {nutritionLog.calories_target} kcal
                </span>
              </div>
              <p className="font-mono-tabular text-xs text-[#D1D5DB]">
                <span className="font-semibold text-[#F43F8E]">{caloriesRemaining} kcal</span>{' '}
                remaining today
              </p>
              <p className="font-mono-tabular pt-1 text-[11px] text-[#9CA3AF]">
                {loggedMealCount} of {nutritionLog.meals.length} daily meals logged
              </p>
            </div>

            <DepthRing3D
              pct={calPct}
              size={92}
              strokeWidth={7}
              valueText={`${calPct}%`}
            />
          </div>

          {/* Protein, Carbs & Fat */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-5 sm:p-6">
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>Macro Split Consumed</span>
              <span className="font-mono-tabular font-semibold text-[#34D399]">
                {proteinRemaining}g protein left
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans font-semibold text-[#FAF8F5]">Protein</span>
                  <span className="text-[#34D399]">
                    {formatWeight(completed.protein_g, unitSystem)} /{' '}
                    {formatWeight(nutritionLog.protein_target_g, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[#34D399] transition-all duration-700 ease-out"
                    style={{ width: `${proPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans text-[#9CA3AF]">Carbohydrates</span>
                  <span className="text-[#D1D5DB]">
                    {formatWeight(completed.carbs_g, unitSystem)} /{' '}
                    {formatWeight(carbTargetG, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[#F59E0B] transition-all duration-700 ease-out"
                    style={{ width: `${carbPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans text-[#9CA3AF]">Healthy Fats</span>
                  <span className="text-[#D1D5DB]">
                    {formatWeight(completed.fat_g, unitSystem)} /{' '}
                    {formatWeight(fatTargetG, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-[#60A5FA] transition-all duration-700 ease-out"
                    style={{ width: `${fatPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Hydration Tracker */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121318] p-5 sm:p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span className="flex items-center gap-1.5">
                <Droplets className="h-3.5 w-3.5 text-[#60A5FA]" />
                <span>Daily Hydration</span>
              </span>
              <span className="font-mono-tabular font-semibold text-[#60A5FA]">{waterPct}%</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <div className="font-mono-tabular text-2xl font-extrabold text-[#FAF8F5]">
                {formatVolume(nutritionLog.water_consumed_ml, unitSystem)}
              </div>
              <div className="font-mono-tabular text-xs text-[#6B7280]">
                Goal {formatVolume(nutritionLog.water_target_ml, unitSystem)}
              </div>
            </div>

            {/* 8-segment hydration bar */}
            <div className="mt-3.5 grid grid-cols-8 gap-1.5" aria-hidden="true">
              {Array.from({ length: totalGlasses }).map((_, i) => (
                <div
                  key={i}
                  className={`h-2 rounded-full transition-colors duration-300 ${
                    i < filledGlasses ? 'bg-[#60A5FA]' : 'bg-white/[0.08]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => addWater(-250)}
              className="min-h-[44px] rounded-xl border border-white/10 bg-[#0E0F13] px-3.5 font-mono-tabular text-xs font-semibold text-[#9CA3AF] hover:text-white"
            >
              -250
            </button>
            <button
              type="button"
              onClick={() => addWater(250)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0E0F13] font-mono-tabular text-xs font-semibold text-[#FAF8F5] hover:border-[#60A5FA]/50"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(500)}
              className="min-h-[44px] flex-1 rounded-xl bg-[#60A5FA]/15 font-mono-tabular text-xs font-semibold text-[#60A5FA] hover:bg-[#60A5FA]/25"
            >
              +500 ml
            </button>
          </div>
        </div>
      </section>

      {/* 2.5 Smart Plate AI — Live Camera Macro Scanner Strip */}
      <section className="phoenix-surface flex flex-col justify-between gap-4 rounded-2xl border-[#E11D74]/25 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F43F8E]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Smart Plate AI · Instant Meal Camera Scanner</span>
          </p>
          <h2 className="text-lg font-bold text-[#FAF8F5]">
            Snap Your Plate to Estimate Calories &amp; Macros
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[#9CA3AF]">
            Trigger a live camera session or upload any food photo—Indian thali, home-cooked bowl, or shake—and log verified macro estimates directly into your daily nutrition diary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openSmartPlate(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-lg shadow-[#E11D74]/25 transition hover:brightness-110"
          >
            <Camera className="h-4 w-4" />
            <span>Scan Meal Camera</span>
          </button>
          <button
            type="button"
            onClick={() => openSmartPlate(false)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0E0F13] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#E11D74]/50"
          >
            <span>Open Uploader</span>
          </button>
        </div>
      </section>

      {/* 3. Today's Image-Led Phoenix 3D Meal Slots (Breakfast, Lunch, Dinner, Snacks) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">Today’s Curated Menu</p>
            <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
              Breakfast, Lunch, Dinner &amp; Snacks
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Tap any plate photograph to scale portions or view step-by-step preparation
          </p>
        </div>

        <div className="phoenix-perspective grid gap-6 md:grid-cols-2">
          {orderedMealEntries.map(({ meal, originalIdx }) => {
            const catMeta = MEAL_CATEGORIES.find(c => c.key === meal.meal_type);
            const slotLabel =
              meal.meal_type === 'snack' ? 'Snacks' : catMeta?.label ?? meal.meal_type;
            const dishImage = getFoodImage(meal);
            const recipe = getFoodRecipeDetails(meal);
            const macroTotalG = Math.max(
              1,
              meal.protein_g + (meal.carbs_g ?? 0) + (meal.fat_g ?? 0),
            );
            const pShare = Math.round((meal.protein_g / macroTotalG) * 100);
            const cShare = Math.round(((meal.carbs_g ?? 0) / macroTotalG) * 100);
            const fShare = Math.max(0, 100 - pShare - cShare);

            return (
              <DepthCard
                key={`${meal.meal_type}-${originalIdx}`}
                as="article"
                intensity={2.4}
                className={`group flex flex-col justify-between rounded-3xl transition ${
                  meal.completed ? 'border-[#34D399]/30' : 'hover:border-white/20'
                }`}
              >
                {/* Hero Photography Composition + Frosted Glass Overlay */}
                <button
                  type="button"
                  onClick={() => openMealDetail(meal, originalIdx)}
                  className="relative block h-64 w-full text-left sm:h-72"
                >
                  <MediaFrame
                    key={dishImage}
                    src={dishImage}
                    alt={`${slotLabel}: ${meal.name}`}
                    className="h-full w-full"
                    imgClassName="transition duration-500 group-hover:scale-[1.04]"
                    scrim
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/30 to-[#09090B]/35"
                  />

                  {/* Top Frosted Metadata Strip */}
                  <div className="absolute left-4 right-4 top-4 z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-white/[0.14] bg-[#09090B]/65 px-3 py-1.5 text-xs backdrop-blur-md shadow-lg shadow-black/40">
                      <span className="font-bold text-[#F43F8E]">{slotLabel}</span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="flex items-center gap-1 font-mono-tabular text-[#E5E7EB]">
                        <Clock className="h-3 w-3 text-[#C0C6D4]" />
                        {recipe.prepTimeMin}m
                      </span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="font-mono-tabular text-[#D1D5DB]">
                        {meal.quantity ?? 1}×
                      </span>
                    </div>

                    <span
                      className={`rounded-xl border px-3 py-1.5 font-mono-tabular text-xs font-bold backdrop-blur-md shadow-lg shadow-black/40 ${
                        meal.completed
                          ? 'border-[#34D399]/45 bg-[#09090B]/70 text-[#34D399]'
                          : 'border-white/[0.14] bg-[#09090B]/65 text-[#FAF8F5]'
                      }`}
                    >
                      {meal.calories} kcal
                    </span>
                  </div>

                  {/* Bottom Culinary Title + Glassmorphic Macro Bar */}
                  <div className="absolute inset-x-4 bottom-4 z-10 space-y-2.5">
                    <div>
                      <h3 className="truncate text-xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-2xl">
                        {meal.name}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-[#D1D5DB]">
                        {meal.serving_size ?? '1 serving'} · {meal.description}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/[0.14] bg-[#09090B]/72 p-3 backdrop-blur-md shadow-[0_14px_30px_-10px_rgba(0,0,0,0.85)]">
                      <div className="font-mono-tabular grid grid-cols-3 divide-x divide-white/10 text-center text-xs">
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Protein</div>
                          <div className="mt-0.5 font-bold text-[#34D399]">
                            {formatWeight(meal.protein_g, unitSystem)}
                          </div>
                        </div>
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Carbs</div>
                          <div className="mt-0.5 font-semibold text-[#FAF8F5]">
                            {formatWeight(meal.carbs_g ?? 0, unitSystem)}
                          </div>
                        </div>
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Fats</div>
                          <div className="mt-0.5 font-semibold text-[#FAF8F5]">
                            {formatWeight(meal.fat_g ?? 0, unitSystem)}
                          </div>
                        </div>
                      </div>

                      <div
                        className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                        aria-hidden="true"
                      >
                        <div className="bg-[#34D399]" style={{ width: `${pShare}%` }} />
                        <div className="bg-[#F59E0B]" style={{ width: `${cShare}%` }} />
                        <div className="bg-[#60A5FA]" style={{ width: `${fShare}%` }} />
                      </div>
                    </div>
                  </div>
                </button>

                {/* Tactile Action Deck */}
                <div className="space-y-3 bg-[#0E0F13]/85 p-4 backdrop-blur-md sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#09090B]/80 p-1">
                      <button
                        type="button"
                        onClick={() => changeMealPortion(originalIdx, -0.5)}
                        aria-label={`Decrease portion for ${meal.name}`}
                        className="min-h-[36px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold text-[#D1D5DB] transition hover:bg-white/[0.06] hover:text-white"
                      >
                        -0.5×
                      </button>
                      <span className="font-mono-tabular px-2 text-xs font-bold text-[#FAF8F5]">
                        {meal.quantity ?? 1}×
                      </span>
                      <button
                        type="button"
                        onClick={() => changeMealPortion(originalIdx, 0.5)}
                        aria-label={`Increase portion for ${meal.name}`}
                        className="min-h-[36px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold text-[#D1D5DB] transition hover:bg-white/[0.06] hover:text-white"
                      >
                        +0.5×
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleMealCompleted(originalIdx)}
                      className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap transition sm:flex-initial ${
                        meal.completed
                          ? 'border-[#34D399]/60 bg-[#34D399]/18 text-[#34D399] shadow-md shadow-[#34D399]/10'
                          : 'border-[#E11D74]/40 bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white shadow-lg shadow-[#E11D74]/20 hover:brightness-110'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{meal.completed ? 'Logged to Diary' : `Log ${slotLabel}`}</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRemixSlotIdx(originalIdx);
                        setCatalogSearch('');
                        setSelectedCategory(null);
                      }}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#121318] px-3 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap transition hover:border-[#E11D74]/50"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#F43F8E]" />
                      <span>Swap Dish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openMealDetail(meal, originalIdx)}
                      className="flex min-h-[42px] items-center justify-center rounded-xl border border-white/10 bg-[#121318] px-4 text-xs font-semibold text-[#D1D5DB] whitespace-nowrap transition hover:text-white"
                    >
                      Recipe
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManualSlotIdx(originalIdx);
                        setManualForm(EMPTY_MANUAL_ENTRY);
                        setManualError(null);
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#121318] px-3.5 text-xs font-semibold text-[#9CA3AF] whitespace-nowrap transition hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Custom</span>
                    </button>
                  </div>
                </div>
              </DepthCard>
            );
          })}
        </div>
      </section>

      {/* 4. AI-Powered Meal Recommendations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F43F8E]" />
            <h2 className="text-xl font-bold capitalize text-[#FAF8F5]">
              AI Picks For Your {profile.goal.replace('_', ' ')} Goal
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Matched to <span className="capitalize text-[#D1D5DB]">{profile.dietary_preference.replace('_', ' ')}</span> preferences
          </p>
        </div>

        <div className="phoenix-perspective grid gap-5 md:grid-cols-3">
          {aiRecommendedFoods.map(food => (
            <DepthCard
              key={food.id}
              intensity={2.4}
              className="group overflow-hidden rounded-2xl transition hover:border-[#E11D74]/40"
            >
              <button
                type="button"
                onClick={() => openFoodDetail(food)}
                className="w-full text-left"
              >
                <div className="relative h-52 w-full">
                  <MediaFrame
                    src={getFoodImage(food)}
                    alt={food.name}
                    className="h-full w-full"
                    imgClassName="transition duration-500 group-hover:scale-[1.04]"
                    scrim
                  />
                  <div className="font-mono-tabular absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between rounded-xl border border-white/[0.12] bg-[#09090B]/70 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
                    <span className="text-[#34D399]">{food.protein_g}g protein</span>
                    <span className="text-white">{food.calories} kcal</span>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-xs font-medium text-[#F43F8E]">
                    {FOOD_CATEGORIES.find(c => c.key === food.category)?.label ?? food.category}
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#FAF8F5]">{food.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                    {food.description}
                  </p>
                </div>
              </button>
            </DepthCard>
          ))}
        </div>
      </section>

      {/* 5. Protein Shake & Smoothie Bar */}
      <section className="space-y-6 rounded-3xl border border-white/[0.08] bg-[#121318] p-5 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">
              Recovery Shakes &amp; Homemade Drinks
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
              Protein Shake &amp; Smoothie Bar
            </h2>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { key: 'all', label: 'All (10)' },
                { key: 'shakes', label: 'Protein Shakes' },
                { key: 'smoothies', label: 'Smoothies & Fruit Bowls' },
              ] as const
            ).map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setShakeBarTab(tab.key)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  shakeBarTab === tab.key
                    ? 'bg-[#E11D74] text-white'
                    : 'border border-white/10 bg-[#0E0F13] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {shakesAndSmoothies.map(drink => (
            <div
              key={drink.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0F13] transition hover:border-white/20"
            >
              <button
                type="button"
                onClick={() => openFoodDetail(drink)}
                className="text-left"
              >
                <div className="relative h-44 w-full">
                  <MediaFrame
                    src={getFoodImage(drink)}
                    alt={drink.name}
                    className="h-full w-full"
                    imgClassName="transition duration-500 group-hover:scale-[1.04]"
                    scrim
                  />
                  <div className="font-mono-tabular absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#34D399]">{drink.protein_g}g P</span>
                    <span className="text-white">{drink.calories} kcal</span>
                  </div>
                </div>
                <div className="p-4 pb-2">
                  <h3 className="text-sm font-bold leading-snug text-[#FAF8F5]">{drink.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                    {drink.description}
                  </p>
                </div>
              </button>

              <div className="flex gap-2 p-4 pt-2">
                <button
                  type="button"
                  onClick={() => replaceMealWithFood('snack', drink, 1, false)}
                  className="min-h-[40px] flex-1 rounded-xl border border-white/10 bg-[#16171D] px-2.5 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#E11D74]"
                >
                  Set Snack
                </button>
                <button
                  type="button"
                  onClick={() => openFoodDetail(drink)}
                  className="min-h-[40px] rounded-xl border border-white/10 px-3 text-xs font-medium text-[#9CA3AF] hover:text-white"
                >
                  Recipe
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Meal Discovery Section */}
      <section className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#F43F8E]">
              Culinary Explorer · {FOODS.length} Dishes
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">Discover Healthy Meals</h2>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#6B7280]" />
            <input
              type="text"
              value={discoverySearch}
              onChange={e => {
                setDiscoverySearch(e.target.value);
                setShowAllDiscovery(false);
              }}
              placeholder="Search paneer, oats, mango shake, nuts..."
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#121318] py-2.5 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
            />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {DISCOVERY_FILTERS.map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setDiscoveryFilter(f.key);
                setShowAllDiscovery(false);
              }}
              className={`min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                discoveryFilter === f.key
                  ? 'bg-gradient-to-r from-[#E11D74] to-[#BE185D] text-white'
                  : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {discoveryFoods.length > 0 ? (
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {discoveryFoods.map(food => {
                const recipe = getFoodRecipeDetails(food);
                return (
                  <article
                    key={food.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#121318] transition hover:border-white/20"
                  >
                    <button
                      type="button"
                      onClick={() => openFoodDetail(food)}
                      className="text-left"
                    >
                      <div className="relative h-52 w-full">
                        <MediaFrame
                          src={getFoodImage(food)}
                          alt={food.name}
                          className="h-full w-full"
                          imgClassName="transition duration-500 group-hover:scale-[1.03]"
                          scrim
                        />
                        <div className="absolute bottom-3 left-4 right-4 z-10 flex items-center justify-between text-xs text-white">
                          <span className="font-semibold text-[#F43F8E]">
                            {food.vegetarian ? 'Vegetarian' : 'Non-Veg'} · {recipe.prepTimeMin}m
                          </span>
                          <span className="font-mono-tabular font-bold">{food.calories} kcal</span>
                        </div>
                      </div>

                      <div className="p-5 pb-3">
                        <h3 className="text-base font-bold text-[#FAF8F5]">{food.name}</h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {food.description}
                        </p>
                        <div className="font-mono-tabular mt-3 flex gap-3 text-xs text-[#D1D5DB]">
                          <span className="font-semibold text-[#34D399]">P {food.protein_g}g</span>
                          <span className="text-[#9CA3AF]">C {food.carbs_g}g</span>
                          <span className="text-[#9CA3AF]">F {food.fat_g}g</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex gap-2 border-t border-white/[0.06] px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => openFoodDetail(food)}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#1D1E26] px-3 text-xs font-semibold text-[#FAF8F5] transition hover:bg-[#E11D74] hover:text-white"
                      >
                        View Recipe &amp; Add to Diary
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {allFilteredDiscovery.length > 12 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllDiscovery(v => !v)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#121318] px-6 text-xs font-semibold text-[#FAF8F5] transition hover:border-[#E11D74]/60 hover:text-white"
                >
                  <span>
                    {showAllDiscovery
                      ? 'Show Top 12 Featured Dishes'
                      : `Explore All ${allFilteredDiscovery.length} Matching Dishes`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#F43F8E] transition-transform ${
                      showAllDiscovery ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[#121318] p-8 text-center">
            <UtensilsCrossed className="mx-auto h-6 w-6 text-[#9CA3AF]" />
            <p className="mt-2 text-sm font-medium text-[#FAF8F5]">No matching dishes found</p>
            <button
              type="button"
              onClick={() => {
                setDiscoveryFilter('all');
                setDiscoverySearch('');
                setShowAllDiscovery(false);
              }}
              className="mt-3 min-h-[44px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-[#F43F8E]"
            >
              Reset Filters
            </button>
          </div>
        )}
      </section>

      {/* Full-Screen Editorial Meal Detail Modal */}
      <FuelMealDetailModal
        target={detailTarget}
        selectedSlot={detailSlot}
        portion={detailPortion}
        unitSystem={unitSystem}
        onChangeSlot={setDetailSlot}
        onChangePortion={setDetailPortion}
        onClose={() => setDetailTarget(null)}
        onAddToDiary={() => {
          if (!detailTarget) return;
          const sourceFood =
            detailTarget.kind === 'food'
              ? detailTarget.food
              : detailTarget.meal.food_id
              ? FOOD_BY_ID[detailTarget.meal.food_id]
              : undefined;

          if (sourceFood) {
            const ok = replaceMealWithFood(detailSlot, sourceFood, detailPortion, true);
            if (!ok) return;
          } else if (detailTarget.kind === 'meal') {
            const targetExistingIdx = nutritionLog.meals.findIndex(
              m => m.meal_type === detailSlot,
            );
            const slotIdxToUpdate =
              targetExistingIdx >= 0 ? targetExistingIdx : detailTarget.slotIdx;
            const wasAlreadyCompleted = Boolean(
              nutritionLog.meals[slotIdxToUpdate]?.completed,
            );
            if (
              !wasAlreadyCompleted &&
              !isProUnlocked &&
              loggedMealCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
            ) {
              onOpenPaywall(
                `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro to log all daily meals.`,
              );
              return;
            }
            const updated = {
              ...rescaleMeal(detailTarget.meal, detailPortion),
              meal_type: detailSlot,
              completed: true,
            };
            const nextMeals = nutritionLog.meals.map((m, i) =>
              i === slotIdxToUpdate ? updated : m,
            );
            onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
          }
          setDetailTarget(null);
        }}
      />

      {/* Remix & Catalog Browser Modal */}
      {remixSlotIdx !== null && activeRemixMeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0E0F13] p-6">
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <p className="text-xs font-medium capitalize text-[#F43F8E]">
                  Remix {activeRemixMeal.meal_type}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
                  Replacing {activeRemixMeal.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRemixSlotIdx(null)}
                aria-label="Close remix modal"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeSourceFood && (
              <div className="mt-5 space-y-3">
                <div className="text-xs font-semibold text-[#9CA3AF]">Remix Goal</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {REMIX_GOALS.map(g => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setRemixGoal(g.key)}
                      className={`min-h-[56px] rounded-xl border p-3 text-left transition ${
                        remixGoal === g.key
                          ? 'border-[#E11D74] bg-[#E11D74]/15 text-white'
                          : 'border-white/10 bg-[#16171D] text-[#9CA3AF]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{g.label}</div>
                      <div className="text-[11px] opacity-75">{g.hint}</div>
                    </button>
                  ))}
                </div>

                {smartRemixOptions.length > 0 ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {smartRemixOptions.slice(0, 6).map(option => {
                      const delta = macroDelta(activeSourceFood, option);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => replaceSlotIndexWithFood(remixSlotIdx, option)}
                          className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#16171D] p-3 text-left transition hover:border-[#E11D74]"
                        >
                          <MediaFrame
                            src={getFoodImage(option)}
                            alt={option.name}
                            className="h-14 w-14 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-[#FAF8F5]">
                                {option.name}
                              </span>
                              <span className="font-mono-tabular shrink-0 text-xs font-semibold text-[#34D399]">
                                {option.protein_g}g P
                              </span>
                            </div>
                            <div className="font-mono-tabular mt-1 flex gap-3 text-xs text-[#9CA3AF]">
                              <span>
                                {option.calories} kcal ({delta.calories >= 0 ? `+${delta.calories}` : delta.calories})
                              </span>
                              <span>
                                P {delta.protein_g >= 0 ? `+${delta.protein_g}` : delta.protein_g}g
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#9CA3AF]">
                    No stricter matches under this filter—browse compatible foods below.
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
              <div className="text-xs font-semibold text-[#9CA3AF]">
                Browse Full Food Catalog ({FOODS.length} items)
              </div>
              <div className="relative">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#6B7280]" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={e => setCatalogSearch(e.target.value)}
                  placeholder="Search foods (e.g. paneer, salmon, oats, tofu)..."
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] py-2 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#E11D74]"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                    selectedCategory === null
                      ? 'bg-[#E11D74] text-white'
                      : 'bg-[#16171D] text-[#9CA3AF]'
                  }`}
                >
                  All
                </button>
                {FOOD_CATEGORIES.map(cat => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                      selectedCategory === cat.key
                        ? 'bg-[#E11D74] text-white'
                        : 'bg-[#16171D] text-[#9CA3AF]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2">
                {catalogOptions.map(food => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => replaceSlotIndexWithFood(remixSlotIdx, food)}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#121318] p-2.5 text-left transition hover:border-[#E11D74]"
                  >
                    <MediaFrame
                      src={getFoodImage(food)}
                      alt={food.name}
                      className="h-12 w-12 shrink-0 rounded-lg"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#FAF8F5]">{food.name}</div>
                      <div className="font-mono-tabular mt-0.5 text-xs text-[#9CA3AF]">
                        {food.calories} kcal · {food.protein_g}g P
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Meal Entry Modal */}
      {manualSlotIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={submitManualMeal}
            className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#0E0F13] p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#FAF8F5]">Log Custom Meal</h3>
              <button
                type="button"
                onClick={() => setManualSlotIdx(null)}
                aria-label="Close manual entry"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {manualError && (
              <div className="rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]">
                {manualError}
              </div>
            )}

            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs text-[#9CA3AF]">Food Name *</label>
                <input
                  type="text"
                  value={manualForm.name}
                  onChange={e => setManualForm({ ...manualForm, name: e.target.value })}
                  placeholder="e.g. Homemade Chicken Bowl"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 text-[#FAF8F5]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Servings (0.5 - 4)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={manualForm.servings}
                    onChange={e => setManualForm({ ...manualForm, servings: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 font-mono-tabular text-[#FAF8F5]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Calories / serving *</label>
                  <input
                    type="number"
                    value={manualForm.calories}
                    onChange={e => setManualForm({ ...manualForm, calories: e.target.value })}
                    placeholder="450"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 font-mono-tabular text-[#FAF8F5]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Protein (g) *</label>
                  <input
                    type="number"
                    value={manualForm.protein}
                    onChange={e => setManualForm({ ...manualForm, protein: e.target.value })}
                    placeholder="35"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 font-mono-tabular text-[#FAF8F5]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Carbs (g)</label>
                  <input
                    type="number"
                    value={manualForm.carbs}
                    onChange={e => setManualForm({ ...manualForm, carbs: e.target.value })}
                    placeholder="40"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 font-mono-tabular text-[#FAF8F5]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Fat (g)</label>
                  <input
                    type="number"
                    value={manualForm.fat}
                    onChange={e => setManualForm({ ...manualForm, fat: e.target.value })}
                    placeholder="12"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 font-mono-tabular text-[#FAF8F5]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9CA3AF]">
                  Ingredients (comma-separated)
                </label>
                <input
                  type="text"
                  value={manualForm.ingredients}
                  onChange={e => setManualForm({ ...manualForm, ingredients: e.target.value })}
                  placeholder="chicken breast, rice, avocado"
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#16171D] px-3 text-[#FAF8F5]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualSlotIdx(null)}
                className="min-h-[44px] rounded-xl border border-white/10 px-4 py-2 text-sm text-[#9CA3AF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
              >
                Save Custom Meal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Smart Plate AI Camera & Macro Estimation Modal */}
      {showSmartPlate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 backdrop-blur-sm sm:p-6">
          <div className="phoenix-surface animate-enter max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-xs font-semibold text-[#F43F8E]">
                  Nutrition Scanner · Smart Plate AI
                </p>
                <h2 className="text-lg font-extrabold text-[#FAF8F5]">
                  Camera Meal Macro Estimator
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSmartPlate(false)}
                aria-label="Close Smart Plate AI scanner"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <SmartPlatePanel
              dietaryPreference={profile.dietary_preference}
              goal={profile.goal}
              autoStartCamera={smartPlateAutoCamera}
              onLogAnalyzedMeal={handleSmartPlateLog}
            />
          </div>
        </div>
      )}
    </div>
  );
};
