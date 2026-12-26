import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Flame,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { Meal, NutritionLog, Profile } from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import {
  FEATURED_DISCOVERY_IDS,
  FOOD_BY_ID,
  FOOD_CATEGORIES,
  FOODS,
  type Food,
  type MealSlot,
} from '@/lib/food-catalog';
import {
  clampPortionScale,
  completedMacros,
  foodToMeal,
  foodsForSlot,
  formatVolume,
  formatWeight,
  getMealNutritionSource,
  isFoodAllowed,
  MEAL_CATEGORIES,
  rescaleMeal,
  sumMacros,
  type UnitSystem,
} from '@/lib/nutrition-data';
import { buildWeeklyMealPlanDays } from '@/lib/meal-planner';
import {
  FOOD_GROUP_LABELS,
  validateNutritionPlan,
} from '@/lib/nutrition-validation';
import { computeMacroSplitTargets } from '@/lib/nutrition-targets';
import {
  getMealRemixNutritionMeta,
  REMIX_GOALS,
  recommendSwapQuantity,
  scoreAndRankRemixOptions,
  type RemixGoal,
} from '@/lib/meal-remix';
import { getFoodCostInr } from '@/lib/intelligence-engine';
import type { TransformationDnaProfile } from '@/lib/transformation-dna';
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
import {
  FREE_TIER_LIMITS,
  IS_FREE_BETA_MODE,
  getDayIndexForDateKey,
} from '@/lib/storage';
import heroSpreadImg from '@/assets/images/beyond_culinary_nutrition_1795865039038.jpg';
import { MediaFrame } from '@/components/MediaFrame';
import { DepthCard, DepthRing3D } from '@/components/Phoenix3D';
import {
  FuelMealDetailModal,
  type FuelDetailTarget,
} from '@/components/FuelMealDetailModal';
import { SmartPlatePanel } from '@/components/SmartPlatePanel';
import { WaterIntakeChart } from '@/components/WaterIntakeChart';
import { MedicalDisclaimerBanner } from '@/components/MedicalDisclaimerBanner';
import { CrystalWaterGlass } from '@/components/CrystalWaterGlass';
import {
  AchievementCelebration,
  AnimatedNumber,
  GPUProgressBar,
  HeroFloatingSculpture,
  TactileButton,
  type UnlockedAchievement,
} from '@/components/MotionPrimitives';
import { useMotionPreferences } from '@/lib/motion';
import {
  convertIndianKitchenIngredients,
  type KitchenConverterGoal,
} from '@/lib/indian-kitchen-converter';

export interface CelebrityFuelInspiration {
  name: string;
  dietaryStyle: string;
  filter: DiscoveryFilter;
}

interface FuelViewProps {
  profile: Profile;
  nutritionLog: NutritionLog;
  nutritionLogsByDate?: Record<string, NutritionLog>;
  isProUnlocked: boolean;
  celebrityInspiration?: CelebrityFuelInspiration | null;
  safetyScreening?: SafetyScreeningProfile;
  safetyEvaluation?: SafetyScreeningEvaluation;
  transformationDna?: TransformationDnaProfile;
  onOpenSafetyScreening?: () => void;
  onOpenLegalTrust?: () => void;
  onClearCelebrityInspiration?: () => void;
  onOpenPaywall: (reason: string) => void;
  onUpdateNutrition: (nextLog: NutritionLog) => void;
  onLogAnalyzedMeal?: (slot: MealSlot, meal: Meal) => boolean;
}

export type DiscoveryFilter =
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
  nutritionLogsByDate,
  isProUnlocked,
  celebrityInspiration = null,
  safetyScreening,
  safetyEvaluation,
  transformationDna,
  onOpenSafetyScreening,
  onOpenLegalTrust,
  onClearCelebrityInspiration,
  onOpenPaywall,
  onUpdateNutrition,
  onLogAnalyzedMeal,
}) => {
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('metric');
  const [discoveryFilter, setDiscoveryFilter] = useState<DiscoveryFilter>(
    celebrityInspiration?.filter ?? 'all',
  );
  const [discoverySearch, setDiscoverySearch] = useState('');
  const [showAllDiscovery, setShowAllDiscovery] = useState(false);
  const [shakeBarTab, setShakeBarTab] = useState<ShakeBarTab>('all');

  useEffect(() => {
    if (!celebrityInspiration) return;
    setDiscoveryFilter(celebrityInspiration.filter);
    setShowAllDiscovery(false);
    const el = document.getElementById('celebrity-fuel-discovery');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [celebrityInspiration]);

  // Smart Plate AI modal & live camera trigger state
  const { canAnimate } = useMotionPreferences();
  const [showSmartPlate, setShowSmartPlate] = useState(false);
  const [smartPlateAutoCamera, setSmartPlateAutoCamera] = useState(false);
  const [closingModal, setClosingModal] = useState<'remix' | 'manual' | 'smartPlate' | null>(null);
  const modalCloseTimerRef = useRef<number | null>(null);

  // Detail modal state (can open a catalog Food or a Meal from today's plan)
  const [detailTarget, setDetailTarget] = useState<FuelDetailTarget | null>(null);
  const [detailSlot, setDetailSlot] = useState<MealSlot>('lunch');
  const [detailPortion, setDetailPortion] = useState<number>(1);

  // Remix modal & animated swap delta feedback state
  const [remixSlotIdx, setRemixSlotIdx] = useState<number | null>(null);
  const [remixGoal, setRemixGoal] = useState<RemixGoal>('target_fit');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [lastSwappedMeal, setLastSwappedMeal] = useState<{
    slotIdx: number;
    fromName: string;
    calDelta: number;
    proteinDelta: number;
    carbsDelta: number;
    fatDelta: number;
  } | null>(null);
  const [justLoggedSlotIdx, setJustLoggedSlotIdx] = useState<number | null>(null);
  const [portionPulseSlotIdx, setPortionPulseSlotIdx] = useState<number | null>(null);
  const [swapTransitionTicks, setSwapTransitionTicks] = useState<Record<number, number>>({});
  const [mealPhotoDepth, setMealPhotoDepth] = useState<{
    idx: number;
    x: number;
    y: number;
    pressed: boolean;
  } | null>(null);
  const swapTimerRef = useRef<number | null>(null);
  const logConfirmTimerRef = useRef<number | null>(null);
  const portionPulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
      if (logConfirmTimerRef.current !== null) window.clearTimeout(logConfirmTimerRef.current);
      if (portionPulseTimerRef.current !== null) window.clearTimeout(portionPulseTimerRef.current);
    };
  }, []);

  const triggerLoggedConfirm = useCallback(
    (idx: number) => {
      if (!canAnimate || idx < 0) return;
      setJustLoggedSlotIdx(idx);
      if (logConfirmTimerRef.current !== null) window.clearTimeout(logConfirmTimerRef.current);
      logConfirmTimerRef.current = window.setTimeout(() => setJustLoggedSlotIdx(null), 1050);
    },
    [canAnimate],
  );

  const triggerPortionPulse = useCallback(
    (idx: number) => {
      if (!canAnimate || idx < 0) return;
      setPortionPulseSlotIdx(idx);
      if (portionPulseTimerRef.current !== null) window.clearTimeout(portionPulseTimerRef.current);
      portionPulseTimerRef.current = window.setTimeout(() => setPortionPulseSlotIdx(null), 480);
    },
    [canAnimate],
  );

  // Quick Add / Manual calorie & meal entry modal state
  const [manualSlotIdx, setManualSlotIdx] = useState<number | null>(null);
  const [quickAddMode, setQuickAddMode] = useState<'add' | 'replace'>('add');
  const [manualForm, setManualForm] = useState<ManualEntryInput>(EMPTY_MANUAL_ENTRY);
  const [manualError, setManualError] = useState<string | null>(null);

  // Indian Kitchen Macro Converter state
  const [kitchenInput, setKitchenInput] = useState('3 eggs, 2 rotis, 100g paneer, dal');
  const [kitchenSubmittedText, setKitchenSubmittedText] = useState('3 eggs, 2 rotis, 100g paneer, dal');
  const [kitchenGoal, setKitchenGoal] = useState<KitchenConverterGoal>(
    profile.goal === 'fat_loss' ? 'fat_loss' : 'muscle_gain',
  );

  const kitchenConversion = useMemo(
    () => convertIndianKitchenIngredients(kitchenSubmittedText, kitchenGoal),
    [kitchenSubmittedText, kitchenGoal],
  );

  const completed = useMemo(() => completedMacros(nutritionLog.meals), [nutritionLog.meals]);
  const planned = useMemo(() => sumMacros(nutritionLog.meals), [nutritionLog.meals]);
  const loggedMealCount = useMemo(
    () => nutritionLog.meals.filter(m => m.completed).length,
    [nutritionLog.meals],
  );
  const verifiedLoggedKcal = useMemo(
    () =>
      Math.round(
        nutritionLog.meals
          .filter(m => m.completed && getMealNutritionSource(m) === 'verified_catalog')
          .reduce((s, m) => s + m.calories, 0),
      ),
    [nutritionLog.meals],
  );
  const estimatedLoggedKcal = useMemo(
    () =>
      Math.round(
        nutritionLog.meals
          .filter(m => m.completed && getMealNutritionSource(m) !== 'verified_catalog')
          .reduce((s, m) => s + m.calories, 0),
      ),
    [nutritionLog.meals],
  );
  const combinedFoodPreferences = useMemo(
    () =>
      Array.from(
        new Set([
          ...(profile.food_preferences ?? []),
          ...(safetyScreening?.allergiesAndIntolerances ?? []),
        ]),
      ),
    [profile.food_preferences, safetyScreening?.allergiesAndIntolerances],
  );
  const macroTargets = useMemo(
    () =>
      computeMacroSplitTargets({
        caloriesTarget: nutritionLog.calories_target,
        proteinTargetG: nutritionLog.protein_target_g,
        dietaryPreference: profile.dietary_preference,
        foodPreferences: combinedFoodPreferences,
        ketoCarbLimitG: profile.keto_carb_limit_g ?? null,
      }),
    [
      nutritionLog.calories_target,
      nutritionLog.protein_target_g,
      profile.dietary_preference,
      combinedFoodPreferences,
      profile.keto_carb_limit_g,
    ],
  );
  const carbTargetG = macroTargets.carbsTargetG;
  const fatTargetG = macroTargets.fatTargetG;
  const ketoCarbLimitG = macroTargets.ketoCarbLimitG;

  const nutritionValidation = useMemo(
    () =>
      validateNutritionPlan({
        profile: { ...profile, food_preferences: combinedFoodPreferences },
        meals: nutritionLog.meals,
        caloriesTarget: nutritionLog.calories_target,
        proteinTargetG: nutritionLog.protein_target_g,
        safetyScreening: safetyScreening ?? null,
        autoRemediateMeals: false,
      }).report,
    [
      profile,
      combinedFoodPreferences,
      nutritionLog.meals,
      nutritionLog.calories_target,
      nutritionLog.protein_target_g,
      safetyScreening,
    ],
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

  const weeklyPlanDaysTwoToSeven = useMemo(
    () =>
      buildWeeklyMealPlanDays({
        dietaryPreference: profile.dietary_preference,
        foodPreferences: combinedFoodPreferences,
        goal: profile.goal || 'body_recomposition',
        caloriesTarget: nutritionLog.calories_target,
        proteinTargetG: nutritionLog.protein_target_g,
        dailyCarbLimitG: ketoCarbLimitG,
        baseDayIndex: getDayIndexForDateKey(nutritionLog.log_date),
        todayMeals: nutritionLog.meals,
      }),
    [
      profile.dietary_preference,
      profile.goal,
      combinedFoodPreferences,
      nutritionLog.calories_target,
      nutritionLog.protein_target_g,
      ketoCarbLimitG,
      nutritionLog.log_date,
      nutritionLog.meals,
    ],
  );

  const weeklyLoggedProgress = useMemo(() => {
    const today = new Date();
    const todayKey = nutritionLog.log_date;
    const days: Array<{
      key: string;
      label: string;
      calories: number;
      proteinG: number;
      calTarget: number;
      proTarget: number;
      calPct: number;
      proPct: number;
      isToday: boolean;
    }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const isToday = key === todayKey;
      const entry = nutritionLogsByDate?.[key];
      const dayMacros = isToday
        ? completed
        : entry
        ? completedMacros(entry.meals)
        : { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
      const calTarget = isToday ? nutritionLog.calories_target : (entry?.calories_target ?? nutritionLog.calories_target);
      const proTarget = isToday ? nutritionLog.protein_target_g : (entry?.protein_target_g ?? nutritionLog.protein_target_g);
      const calories = Math.round(dayMacros.calories);
      const proteinG = Math.round(dayMacros.protein_g);
      days.push({
        key,
        label: isToday ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' }),
        calories,
        proteinG,
        calTarget,
        proTarget,
        calPct: Math.min(100, Math.round((calories / Math.max(1, calTarget)) * 100)),
        proPct: Math.min(100, Math.round((proteinG / Math.max(1, proTarget)) * 100)),
        isToday,
      });
    }
    return days;
  }, [nutritionLogsByDate, nutritionLog.log_date, nutritionLog.calories_target, nutritionLog.protein_target_g, completed]);

  // Unified carb & fat targets sourced from macroTargets (computed via computeMacroSplitTargets above)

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
  const waterPct = Math.round(
    (nutritionLog.water_consumed_ml / Math.max(1, nutritionLog.water_target_ml)) * 100,
  );
  const waterExceeded =
    nutritionLog.water_target_ml > 0 &&
    nutritionLog.water_consumed_ml > nutritionLog.water_target_ml;
  const waterExcessMl = Math.max(
    0,
    Math.round(nutritionLog.water_consumed_ml - nutritionLog.water_target_ml),
  );

  const caloriesRemaining = Math.max(0, Math.round(nutritionLog.calories_target - completed.calories));
  const proteinRemaining = Math.max(0, Math.round(nutritionLog.protein_target_g - completed.protein_g));

  // Hydration glass indicators (8 segments representing target hydration)
  const totalGlasses = 8;
  const filledGlasses = Math.min(
    totalGlasses,
    Math.round((nutritionLog.water_consumed_ml / Math.max(1, nutritionLog.water_target_ml)) * totalGlasses),
  );

  // Genuine Nutrition Achievement Celebrations (fires only on false -> true state transitions)
  const todayDateKey = nutritionLog.log_date || new Date().toISOString().slice(0, 10);
  const proteinMet = nutritionLog.protein_target_g > 0 && completed.protein_g >= nutritionLog.protein_target_g;
  const calorieMet = nutritionLog.calories_target > 0 && completed.calories >= Math.round(nutritionLog.calories_target * 0.95);
  const hydrationMet = nutritionLog.water_target_ml > 0 && nutritionLog.water_consumed_ml >= nutritionLog.water_target_ml;
  const allMealsLogged = nutritionLog.meals.length > 0 && loggedMealCount === nutritionLog.meals.length;

  const [activeAchievement, setActiveAchievement] = useState<UnlockedAchievement | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const celebratedKeysRef = useRef<Set<string> | null>(null);
  const prevFuelMilestonesRef = useRef<{
    dateKey: string;
    proteinMet: boolean;
    calorieMet: boolean;
    hydrationMet: boolean;
    allMealsLogged: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
      if (modalCloseTimerRef.current !== null) {
        window.clearTimeout(modalCloseTimerRef.current);
      }
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const storageKey = `transform_ai_fuel_celebrated_${todayDateKey}`;
    if (!celebratedKeysRef.current) {
      const seeded = new Set<string>();
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach(item => {
              if (typeof item === 'string') seeded.add(item);
            });
          }
        }
      } catch {
        // Ignore storage errors
      }
      celebratedKeysRef.current = seeded;
    }

    const currentState = {
      dateKey: todayDateKey,
      proteinMet,
      calorieMet,
      hydrationMet,
      allMealsLogged,
    };

    const prev = prevFuelMilestonesRef.current;
    if (!prev || prev.dateKey !== todayDateKey) {
      prevFuelMilestonesRef.current = currentState;
      return;
    }

    const candidates: Array<{ key: string; unlocked: boolean; title: string; subtitle: string }> = [
      {
        key: 'all_meals',
        unlocked: !prev.allMealsLogged && currentState.allMealsLogged,
        title: 'Daily Menu Complete',
        subtitle: `All ${nutritionLog.meals.length} planned meals logged today`,
      },
      {
        key: 'protein_target',
        unlocked: !prev.proteinMet && currentState.proteinMet,
        title: 'Protein Target Hit',
        subtitle: `${Math.round(completed.protein_g)}g of ${nutritionLog.protein_target_g}g protein locked in`,
      },
      {
        key: 'calorie_target',
        unlocked: !prev.calorieMet && currentState.calorieMet,
        title: 'Daily Fuel Goal Reached',
        subtitle: `${Math.round(completed.calories)} kcal fueled toward ${nutritionLog.calories_target} kcal`,
      },
      {
        key: 'fuel_hydration',
        unlocked: !prev.hydrationMet && currentState.hydrationMet,
        title: 'Hydration Target Reached',
        subtitle: `${formatVolume(nutritionLog.water_target_ml, unitSystem)} daily hydration complete`,
      },
    ];

    prevFuelMilestonesRef.current = currentState;

    const celebratedSet = celebratedKeysRef.current;
    const newlyUnlocked = candidates.find(c => c.unlocked && !celebratedSet.has(c.key));
    if (!newlyUnlocked) return;

    celebratedSet.add(newlyUnlocked.key);
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(Array.from(celebratedSet)));
    } catch {
      // Ignore storage errors
    }

    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
    }
    setActiveAchievement({
      id: `${todayDateKey}-${newlyUnlocked.key}-${Date.now()}`,
      title: newlyUnlocked.title,
      subtitle: newlyUnlocked.subtitle,
    });
    celebrationTimerRef.current = window.setTimeout(() => {
      setActiveAchievement(null);
    }, 3400);
  }, [
    todayDateKey,
    proteinMet,
    calorieMet,
    hydrationMet,
    allMealsLogged,
    nutritionLog.meals.length,
    completed.protein_g,
    nutritionLog.protein_target_g,
    completed.calories,
    nutritionLog.calories_target,
    nutritionLog.water_target_ml,
    unitSystem,
  ]);

  const closeActiveModal = useCallback(
    (which: 'remix' | 'manual' | 'smartPlate', applyClose: () => void) => {
      if (!canAnimate) {
        applyClose();
        return;
      }
      if (closingModal) return;
      setClosingModal(which);
      if (modalCloseTimerRef.current !== null) {
        window.clearTimeout(modalCloseTimerRef.current);
      }
      modalCloseTimerRef.current = window.setTimeout(() => {
        setClosingModal(null);
        applyClose();
      }, 185);
    },
    [canAnimate, closingModal],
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
    const becomingCompleted = Boolean(target && !target.completed);
    const nextMeals = nutritionLog.meals.map((meal, i) =>
      i === idx ? { ...meal, completed: !meal.completed } : meal,
    );
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    if (becomingCompleted) {
      triggerLoggedConfirm(idx);
    }
  };

  const changeMealPortion = (idx: number, delta: number) => {
    const meal = nutritionLog.meals[idx];
    if (!meal) return;
    const currentQty = meal.quantity ?? 1;
    const nextQty = clampPortionScale(currentQty + delta);
    if (nextQty === currentQty) return;
    const updated = rescaleMeal(meal, nextQty);
    const nextMeals = nutritionLog.meals.map((m, i) => (i === idx ? updated : m));
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    triggerPortionPulse(idx);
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
    const updatedIdx = existingIdx >= 0 ? existingIdx : nextMeals.length - 1;
    if (markCompleted) {
      triggerLoggedConfirm(updatedIdx);
    }
    return true;
  };

  const replaceSlotIndexWithFood = (idx: number, food: Food, quantity = 1) => {
    const previousMeal = nutritionLog.meals[idx];
    const slot = (previousMeal?.meal_type as MealSlot) ?? 'lunch';
    const nextMeal = foodToMeal(food, slot, clampPortionScale(quantity));
    const nextMeals = nutritionLog.meals.map((m, i) => (i === idx ? nextMeal : m));
    onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    setSwapTransitionTicks(prev => ({ ...prev, [idx]: (prev[idx] ?? 0) + 1 }));
    if (previousMeal) {
      setLastSwappedMeal({
        slotIdx: idx,
        fromName: previousMeal.name,
        calDelta: Math.round(nextMeal.calories - previousMeal.calories),
        proteinDelta: Math.round((nextMeal.protein_g - previousMeal.protein_g) * 10) / 10,
        carbsDelta: Math.round(((nextMeal.carbs_g ?? 0) - (previousMeal.carbs_g ?? 0)) * 10) / 10,
        fatDelta: Math.round(((nextMeal.fat_g ?? 0) - (previousMeal.fat_g ?? 0)) * 10) / 10,
      });
      if (swapTimerRef.current !== null) window.clearTimeout(swapTimerRef.current);
      swapTimerRef.current = window.setTimeout(() => setLastSwappedMeal(null), 5000);
    }
    setRemixSlotIdx(null);
    setCatalogSearch('');
    setSelectedCategory(null);
  };

  const submitManualMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualSlotIdx === null) return;
    const currentMeal = nutritionLog.meals[manualSlotIdx];
    const slot = (currentMeal?.meal_type as MealSlot) ?? 'snack';
    const slotLabel =
      slot === 'snack' ? 'Snacks' : MEAL_CATEGORIES.find(c => c.key === slot)?.label ?? slot;

    const normalizedInput: ManualEntryInput = {
      ...manualForm,
      name:
        manualForm.name.trim() ||
        (quickAddMode === 'add' ? `${slotLabel} Quick Add` : `${slotLabel} Custom Meal`),
      protein: manualForm.protein.trim() === '' ? '0' : manualForm.protein,
    };

    const result = buildManualMeal(normalizedInput, slot);
    if ('error' in result) {
      setManualError(result.error);
      return;
    }

    if (quickAddMode === 'add' && currentMeal) {
      if (
        !currentMeal.completed &&
        !isProUnlocked &&
        loggedMealCount >= FREE_TIER_LIMITS.maxDailyMealsLogged
      ) {
        onOpenPaywall(
          `Free plan allows logging up to ${FREE_TIER_LIMITS.maxDailyMealsLogged} meals per day. Unlock Pro to log all daily meals.`,
        );
        return;
      }

      const round1 = (n: number) => Math.round(n * 10) / 10;
      const customNote = manualForm.name.trim();
      const addedTag = customNote
        ? `+ ${customNote} (${result.meal.calories} kcal)`
        : `+ ${result.meal.calories} kcal quick add`;

      const mergedMeal: Meal = {
        ...currentMeal,
        calories: currentMeal.calories + result.meal.calories,
        protein_g: round1(currentMeal.protein_g + result.meal.protein_g),
        carbs_g: round1((currentMeal.carbs_g ?? 0) + (result.meal.carbs_g ?? 0)),
        fat_g: round1((currentMeal.fat_g ?? 0) + (result.meal.fat_g ?? 0)),
        description: `${currentMeal.description} · ${addedTag}`,
        ingredients: [
          ...(currentMeal.ingredients ?? []),
          ...(result.meal.ingredients ?? []),
          ...(customNote ? [customNote] : []),
        ].slice(0, 20),
        completed: true,
      };
      const nextMeals = nutritionLog.meals.map((m, i) =>
        i === manualSlotIdx ? mergedMeal : m,
      );
      onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    } else {
      const nextMeals = nutritionLog.meals.map((m, i) =>
        i === manualSlotIdx ? result.meal : m,
      );
      onUpdateNutrition({ ...nutritionLog, meals: nextMeals });
    }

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
    const isAllergenAndDietSafe = (food: Food) =>
      isFoodAllowed(food, profile.dietary_preference, combinedFoodPreferences);

    if (discoveryFilter === 'all' && !term) {
      const featuredSet = new Set(FEATURED_DISCOVERY_IDS);
      const featured = FEATURED_DISCOVERY_IDS.map(id => FOOD_BY_ID[id]).filter(
        (f): f is Food => Boolean(f) && isAllergenAndDietSafe(f),
      );
      const remaining = FOODS.filter(f => !featuredSet.has(f.id) && isAllergenAndDietSafe(f));
      return [...featured, ...remaining];
    }

    return FOODS.filter(food => {
      if (!isAllergenAndDietSafe(food)) return false;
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
  }, [discoveryFilter, discoverySearch, profile.dietary_preference, combinedFoodPreferences]);

  const discoveryFoods = useMemo(
    () => (showAllDiscovery ? allFilteredDiscovery : allFilteredDiscovery.slice(0, 12)),
    [allFilteredDiscovery, showAllDiscovery],
  );

  // AI meal recommendations matched to goal + dietary preference, guaranteed unique photos
  const aiRecommendedFoods = useMemo(() => {
    const ranked = FOODS.filter(f =>
      isFoodAllowed(f, profile.dietary_preference, combinedFoodPreferences),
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
  }, [profile.dietary_preference, combinedFoodPreferences, profile.goal]);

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
      f =>
        (f.category === 'protein_shakes' || f.category === 'fruits_smoothies') &&
        isFoodAllowed(f, profile.dietary_preference, combinedFoodPreferences),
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
  }, [shakeBarTab, profile.dietary_preference, combinedFoodPreferences]);

  // Remix modal computation (considers remaining daily calories, protein & dietary restrictions)
  const activeRemixMeal = remixSlotIdx !== null ? nutritionLog.meals[remixSlotIdx] : null;
  const activeSourceFood = activeRemixMeal?.food_id ? FOOD_BY_ID[activeRemixMeal.food_id] : undefined;
  const activeSlot = (activeRemixMeal?.meal_type as MealSlot) ?? 'lunch';
  const remixOtherMealsTotals = useMemo(() => {
    if (remixSlotIdx === null) return { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
    return sumMacros(nutritionLog.meals.filter((_, i) => i !== remixSlotIdx));
  }, [nutritionLog.meals, remixSlotIdx]);
  const remixRemainingCalBudget = Math.max(
    120,
    Math.round(nutritionLog.calories_target - remixOtherMealsTotals.calories),
  );
  const remixRemainingProBudget = Math.max(
    5,
    Math.round(nutritionLog.protein_target_g - remixOtherMealsTotals.protein_g),
  );
  const remixRemainingCarbBudget =
    ketoCarbLimitG !== null
      ? Math.max(0, Math.round((ketoCarbLimitG - remixOtherMealsTotals.carbs_g) * 10) / 10)
      : null;
  const remixIsLowProteinCap = Boolean(
    safetyEvaluation?.hasRenal || safetyEvaluation?.blocksHighProteinPrescription,
  );
  const remixExcludeIds = useMemo(
    () =>
      nutritionLog.meals
        .filter((_, i) => i !== remixSlotIdx)
        .map(m => m.food_id)
        .filter((id): id is string => Boolean(id)),
    [nutritionLog.meals, remixSlotIdx],
  );

  const smartRemixOptions = activeSourceFood
    ? scoreAndRankRemixOptions(
        activeSourceFood,
        activeSlot,
        remixGoal,
        profile.dietary_preference,
        combinedFoodPreferences,
        {
          dailyCaloriesTarget: nutritionLog.calories_target,
          dailyProteinTargetG: nutritionLog.protein_target_g,
          dailyCarbLimitG: ketoCarbLimitG,
          otherMealsCalories: remixOtherMealsTotals.calories,
          otherMealsProteinG: remixOtherMealsTotals.protein_g,
          otherMealsCarbsG: remixOtherMealsTotals.carbs_g,
          currentSlotCalories: activeRemixMeal?.calories ?? activeSourceFood.calories,
          currentSlotProteinG: activeRemixMeal?.protein_g ?? activeSourceFood.protein_g,
          excludeFoodIds: remixExcludeIds,
          userGoal: profile.goal,
          isLowProteinCap: remixIsLowProteinCap,
        },
      )
    : [];

  const catalogOptions = foodsForSlot(
    activeSlot,
    profile.dietary_preference,
    combinedFoodPreferences,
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
    <>
      <div className="fuel-cinematic-stage motion-screen-enter space-y-12">
      {/* 1. Editorial Culinary Hero */}
      <section className="motion-hero-entrance phoenix-aura-hero phoenix-surface relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[340px] w-full sm:min-h-[396px]">
          <MediaFrame
            src={heroSpreadImg}
            alt="Minimalist luxury high-protein salmon and charred avocado on dark obsidian slate surrounded by brushed chrome ribbons and emerald studio mist"
            className="absolute inset-0 h-full w-full"
            imgClassName="motion-hero-media-reveal"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#07080B] via-[#07080B]/88 to-[#07080B]/24"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/35 to-transparent"
          />
          <div
            aria-hidden="true"
            className="motion-hero-emerald-beam pointer-events-none absolute -top-10 right-0 h-56 w-4/5 rounded-full bg-gradient-to-r from-transparent via-[#10B981]/32 to-[#6EE7B7]/18 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="motion-emerald-breathe pointer-events-none absolute bottom-2 right-2 h-52 w-52 rounded-full border border-[#34D399]/25 bg-[radial-gradient(circle,rgba(16,185,129,0.28)_0%,rgba(52,211,153,0.10)_42%,transparent_72%)] blur-xl sm:bottom-4 sm:right-6 sm:h-64 sm:w-64"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 1100 380"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
            fill="none"
          >
            <path
              d="M 420 340 C 640 240, 820 310, 1120 110"
              stroke="rgba(52, 211, 153, 0.28)"
              strokeWidth="1.2"
            />
          </svg>

          {/* Interactive 3D Floating Nutrition Sculpture (anchored safely above mobile copy) */}
          <div className="pointer-events-none absolute right-4 top-4 z-10 sm:right-8 sm:top-6">
            <HeroFloatingSculpture className="h-16 w-16 sm:h-28 sm:w-28" />
          </div>

          <div className="relative z-10 flex min-h-[340px] flex-col justify-end p-6 pt-24 sm:min-h-[396px] sm:flex-row sm:items-end sm:justify-between sm:p-10 sm:pt-10">
            <div className="max-w-2xl space-y-3">
              <div className="motion-hero-kicker flex flex-wrap items-center gap-2 text-xs font-semibold text-[#D6B98C]">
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
              <h1 className="motion-hero-title phoenix-metallic-text text-3xl font-extrabold tracking-tight sm:text-5xl">
                Fuel Your Transformation
              </h1>
              <p className="motion-hero-subtitle max-w-xl text-sm leading-relaxed text-[#D1D5DB]">
                {getGoalMealTip(profile.goal)}{' '}
                <span className="font-mono-tabular font-semibold text-white">
                  <AnimatedNumber value={Math.round(planned.calories)} format={v => `${v} kcal`} />
                </span>{' '}
                ·{' '}
                <span className="font-mono-tabular font-semibold text-[#34D399]">
                  <AnimatedNumber value={Math.round(planned.protein_g)} format={v => `${v}g protein`} />
                </span>
                {transformationDna && (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-mono-tabular font-semibold text-[#EAD7B7]">
                      <AnimatedNumber value={transformationDna.nutritionAdherencePct7d} format={v => `${v}%`} /> adherence
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="motion-hero-cta mt-5 flex flex-wrap items-center gap-2.5 self-start sm:mt-0 sm:self-end">
              <TactileButton
                glow="emerald"
                onClick={() => openSmartPlate(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-4 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-105"
              >
                <Camera className="h-4 w-4" />
                <span>Smart Plate AI</span>
              </TactileButton>

              <div className="flex shrink-0 rounded-xl border border-white/15 bg-[#0D0F14]/90 p-1 backdrop-blur-md">
                {(['metric', 'imperial'] as const).map(sys => (
                  <TactileButton
                    key={sys}
                    glow={unitSystem === sys ? 'subtle' : 'none'}
                    onClick={() => setUnitSystem(sys)}
                    className={`min-h-[40px] rounded-lg px-4 py-1.5 text-xs font-bold capitalize whitespace-nowrap ${
                      unitSystem === sys
                        ? 'bg-[#D6B98C] text-[#07080B]'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {sys}
                  </TactileButton>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <MedicalDisclaimerBanner
        context="nutrition"
        compact
        onOpenSafetyScreening={onOpenSafetyScreening}
        onOpenLegalTrust={onOpenLegalTrust}
      />

      {safetyEvaluation && !safetyEvaluation.screeningCompleted && onOpenSafetyScreening && (
        <section className="flex flex-col gap-3 rounded-2xl border border-[#D6B98C]/35 bg-[#D6B98C]/[0.08] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6B98C]">
              Baseline Screening Pending · Maintenance Targets Active
            </p>
            <p className="text-xs leading-relaxed text-[#E5E7EB]">
              Calorie deficits and elevated protein prescriptions remain paused until you complete your health &amp; allergen screening.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSafetyScreening}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#D6B98C] px-4 text-xs font-bold text-[#07080B] hover:bg-[#EAD7B7]"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Complete Baseline Screening</span>
          </button>
        </section>
      )}

      {/* 2. Nutrition Tracking & Hydration Visual Summary */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          {/* Calories Ring & Daily Goal */}
          <DepthCard
            intensity={4.5}
            lightSweep={calPct >= 95}
            style={{ '--stagger': 0 } as React.CSSProperties}
            className="motion-card-enter flex items-center justify-between gap-4 rounded-2xl p-5 sm:p-6"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF]">
                <Flame className="h-3.5 w-3.5 text-[#D6B98C]" />
                <span>Daily Energy Target</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={Math.round(completed.calories)}
                  className="text-3xl font-extrabold text-[#FAF8F5]"
                />
                <span className="font-mono-tabular text-xs text-[#6B7280]">
                  / {nutritionLog.calories_target} kcal
                </span>
              </div>
              <p className="font-mono-tabular text-xs text-[#D1D5DB]">
                <span className="font-semibold text-[#EAD7B7]">
                  <AnimatedNumber value={caloriesRemaining} format={v => `${v} kcal`} />
                </span>{' '}
                remaining today
              </p>
              <p className="font-mono-tabular pt-1 text-[11px] text-[#9CA3AF]">
                {loggedMealCount} of {nutritionLog.meals.length} daily meals logged
              </p>
              {estimatedLoggedKcal > 0 && (
                <p className="font-mono-tabular text-[10px] text-[#FDE68A]">
                  {verifiedLoggedKcal} kcal verified catalog · {estimatedLoggedKcal} kcal AI/manual estimate
                </p>
              )}
            </div>

            <DepthRing3D
              pct={calPct}
              size={96}
              strokeWidth={7.5}
              accent={calPct >= 85 ? 'emerald' : 'champagne'}
              label="Energy"
            />
          </DepthCard>

          {/* Protein, Carbs & Fat Rings + Progress Bars */}
          <DepthCard
            intensity={4.5}
            style={{ '--stagger': 1 } as React.CSSProperties}
            className="motion-card-enter rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
              <span>Macro Split Consumed</span>
              <span className="font-mono-tabular font-semibold text-[#34D399]">
                <AnimatedNumber value={proteinRemaining} format={v => `${v}g`} /> protein left
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-[#07080B]/55 p-2.5 text-center">
              <div className="flex flex-col items-center gap-1">
                <DepthRing3D pct={proPct} size={54} strokeWidth={4.5} accent="emerald" />
                <span className="text-[10px] font-semibold text-[#34D399]">Protein</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <DepthRing3D pct={carbPct} size={54} strokeWidth={4.5} accent="champagne" />
                <span className="text-[10px] font-semibold text-[#EAD7B7]">Carbs</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <DepthRing3D pct={fatPct} size={54} strokeWidth={4.5} accent="silver" />
                <span className="text-[10px] font-semibold text-[#CBD5E1]">Fats</span>
              </div>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans font-semibold text-[#FAF8F5]">Protein</span>
                  <span className="text-[#34D399]">
                    <AnimatedNumber
                      value={completed.protein_g}
                      decimals={1}
                      format={v => formatWeight(v, unitSystem)}
                    />{' '}
                    / {formatWeight(nutritionLog.protein_target_g, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5">
                  <GPUProgressBar
                    pct={proPct}
                    heightClass="h-2"
                    trackClassName="bg-white/[0.08]"
                    barClassName="bg-gradient-to-r from-[#059669] via-[#10B981] to-[#6EE7B7]"
                  />
                </div>
              </div>

              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans text-[#9CA3AF]">
                    Carbohydrates{ketoCarbLimitG !== null ? ` (≤${ketoCarbLimitG}g keto limit)` : ''}
                  </span>
                  <span className="text-[#EAD7B7]">
                    <AnimatedNumber
                      value={completed.carbs_g}
                      decimals={1}
                      format={v => formatWeight(v, unitSystem)}
                    />{' '}
                    / {formatWeight(carbTargetG, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5">
                  <GPUProgressBar
                    pct={carbPct}
                    heightClass="h-2"
                    trackClassName="bg-white/[0.08]"
                    barClassName="bg-gradient-to-r from-[#A3865A] to-[#D6B98C]"
                  />
                </div>
              </div>

              <div>
                <div className="font-mono-tabular flex justify-between text-xs">
                  <span className="font-sans text-[#9CA3AF]">Healthy Fats</span>
                  <span className="text-[#CBD5E1]">
                    <AnimatedNumber
                      value={completed.fat_g}
                      decimals={1}
                      format={v => formatWeight(v, unitSystem)}
                    />{' '}
                    / {formatWeight(fatTargetG, unitSystem)}
                  </span>
                </div>
                <div className="mt-1.5">
                  <GPUProgressBar
                    pct={fatPct}
                    heightClass="h-2"
                    trackClassName="bg-white/[0.08]"
                    barClassName="bg-gradient-to-r from-[#64748B] to-[#94A3B8]"
                  />
                </div>
              </div>
            </div>
          </DepthCard>
        </div>

        {/* Daily Hydration Tracker (Liquid Gauge + Segment Calibration) */}
        <DepthCard
          intensity={4.5}
          style={{ '--stagger': 2 } as React.CSSProperties}
          className={`motion-card-enter flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-4 transition-colors duration-300 ${
            waterPct >= 100 ? 'border-[#34D399]/60 shadow-[0_0_28px_-10px_rgba(16,185,129,0.52)]' : ''
          }`}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-[#9CA3AF]">
              <span className="flex items-center gap-1.5">
                <Droplets className={`h-3.5 w-3.5 shrink-0 ${waterPct >= 100 ? 'text-[#34D399]' : 'text-[#38BDF8]'}`} />
                <span className="whitespace-nowrap">Daily Hydration</span>
              </span>
              <span className={`font-mono-tabular font-semibold whitespace-nowrap ${waterPct >= 100 ? 'text-[#34D399]' : 'text-[#38BDF8]'}`}>
                {waterExceeded ? (
                  <>
                    Target exceeded · <AnimatedNumber value={waterPct} durationMs={400} format={v => `${v}%`} />
                  </>
                ) : (
                  <AnimatedNumber value={waterPct} durationMs={400} format={v => `${v}%`} />
                )}
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <div className="font-mono-tabular text-2xl font-extrabold text-[#FAF8F5]">
                <AnimatedNumber
                  value={nutritionLog.water_consumed_ml}
                  durationMs={400}
                  format={v => formatVolume(v, unitSystem)}
                />
              </div>
              <div className="text-right font-mono-tabular text-xs text-[#6B7280]">
                <div>Goal {formatVolume(nutritionLog.water_target_ml, unitSystem)}</div>
                {waterExceeded && (
                  <div className="mt-0.5 text-[11px] font-medium text-[#6EE7B7]/90">
                    +{formatVolume(waterExcessMl, unitSystem)} above goal
                  </div>
                )}
              </div>
            </div>

            <CrystalWaterGlass
              pct={waterPct}
              consumedMl={nutritionLog.water_consumed_ml}
              targetMl={nutritionLog.water_target_ml}
              goalMet={waterPct >= 100}
              className="mt-3 mb-1"
            />

            {/* 8-segment hydration calibration ticks */}
            <div className="mt-2.5 grid grid-cols-8 gap-1.5" aria-hidden="true">
              {Array.from({ length: totalGlasses }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1 rounded-full transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    i < filledGlasses
                      ? waterPct >= 100
                        ? 'bg-[#34D399] scale-y-110'
                        : 'bg-[#38BDF8] scale-y-110'
                      : 'bg-white/[0.08]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            <TactileButton
              glow="none"
              onClick={() => addWater(-250)}
              className="min-h-[44px] rounded-xl border border-white/10 bg-[#0D0F14] px-3.5 font-mono-tabular text-xs font-semibold text-[#9CA3AF] hover:text-white"
            >
              -250
            </TactileButton>
            <TactileButton
              glow="subtle"
              onClick={() => addWater(250)}
              className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0D0F14] font-mono-tabular text-xs font-semibold text-[#FAF8F5] hover:border-[#34D399]/50"
            >
              +250 ml
            </TactileButton>
            <TactileButton
              glow="emerald"
              onClick={() => addWater(500)}
              className="min-h-[44px] flex-1 rounded-xl border border-[#10B981]/30 bg-[#10B981]/15 font-mono-tabular text-xs font-semibold text-[#6EE7B7] hover:bg-[#10B981]/25"
            >
              +500 ml
            </TactileButton>
          </div>
        </DepthCard>
      </section>

      {/* 2.25 Water Intake Progress Chart (D3) */}
      <WaterIntakeChart
        waterConsumedMl={nutritionLog.water_consumed_ml}
        waterTargetMl={nutritionLog.water_target_ml}
        unitSystem={unitSystem}
        nutritionLogsByDate={nutritionLogsByDate}
        onAddWater={addWater}
      />

      {/* 2.35 ICMR-NIN & EER Uncertainty Validation Panel */}
      <section
        aria-label="Nutrition Safety & ICMR-NIN Validation"
        className="phoenix-surface space-y-4 rounded-2xl border border-white/[0.08] p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                nutritionValidation.status === 'blocked_clinical_referral'
                  ? 'border-[#F87171]/40 bg-[#F87171]/15 text-[#F87171]'
                  : nutritionValidation.amdrWarnings.length > 0 || !nutritionValidation.fiberAdequate
                  ? 'border-[#D6B98C]/40 bg-[#D6B98C]/15 text-[#D6B98C]'
                  : 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
              }`}
            >
              {nutritionValidation.status === 'blocked_clinical_referral' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6B98C]">
                ICMR-NIN Dietary Validation · Uncertainty Ranges
              </p>
              <h2 className="mt-0.5 text-sm font-bold text-[#FAF8F5]">
                {safetyEvaluation && !safetyEvaluation.screeningCompleted
                  ? 'Baseline Screening Required · Maintenance & Conservative Protein Active'
                  : safetyEvaluation?.blocksCalorieDeficit
                  ? 'Calorie Deficit Paused · Maintenance Nutrition Active'
                  : nutritionValidation.amdrCompliant && nutritionValidation.fiberAdequate
                  ? 'Balanced Energy, Protein, Fibre & Micronutrient Bands'
                  : 'Personalized Nutrition Guidance Notes'}
              </h2>
            </div>
          </div>
          {onOpenSafetyScreening && (
            <button
              type="button"
              onClick={onOpenSafetyScreening}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#0D0F14] px-3.5 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#D6B98C]" />
              <span>PAR-Q+ &amp; Allergens ({combinedFoodPreferences.length})</span>
            </button>
          )}
        </div>

        <div className="font-mono-tabular grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0F14] p-3">
            <span className="font-sans text-[11px] text-[#94A3B8]">EER Band (±12%)</span>
            <div className="mt-0.5 font-bold text-[#FAF8F5]">
              {nutritionValidation.eerRange.min}–{nutritionValidation.eerRange.max} kcal
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0F14] p-3">
            <span className="font-sans text-[11px] text-[#94A3B8]">Protein Band</span>
            <div className="mt-0.5 font-bold text-[#34D399]">
              {nutritionValidation.proteinTargetRange.min}–{nutritionValidation.proteinTargetRange.max} g
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0F14] p-3">
            <span className="font-sans text-[11px] text-[#94A3B8]">Fibre (Plan / Goal)</span>
            <div className="mt-0.5 font-bold text-[#EAD7B7]">
              {nutritionValidation.estimatedDailyFiberG}g / {nutritionValidation.fiberTargetRange.min}–{nutritionValidation.fiberTargetRange.max}g
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0F14] p-3">
            <span className="font-sans text-[11px] text-[#94A3B8]">ICMR-NIN Diversity</span>
            <div className="mt-0.5 font-bold text-[#FAF8F5]">
              {nutritionValidation.foodGroupDiversityScore} / 6 groups
            </div>
          </div>
        </div>

        {(nutritionValidation.clinicalNutritionBlocks.length > 0 ||
          nutritionValidation.allergenViolations.length > 0 ||
          nutritionValidation.amdrWarnings.length > 0 ||
          nutritionValidation.guidanceNotes.length > 0) && (
          <div className="space-y-1 text-xs text-[#CBD5E1]">
            {nutritionValidation.clinicalNutritionBlocks.map((msg, i) => (
              <p key={`blk-${i}`} className="text-[#FCA5A5]">• {msg}</p>
            ))}
            {nutritionValidation.allergenViolations.map((msg, i) => (
              <p key={`alg-${i}`} className="text-[#FCA5A5]">• {msg}</p>
            ))}
            {nutritionValidation.amdrWarnings.map((msg, i) => (
              <p key={`amdr-${i}`} className="text-[#FDE68A]">• {msg}</p>
            ))}
            {nutritionValidation.guidanceNotes.slice(0, 2).map((msg, i) => (
              <p key={`g-${i}`} className="text-[#94A3B8]">• {msg}</p>
            ))}
            {nutritionValidation.missingFoodGroups.length > 0 && (
              <p className="text-[11px] text-[#64748B]">
                Missing today: {nutritionValidation.missingFoodGroups.map(g => FOOD_GROUP_LABELS[g]).join(', ')}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 2.5 Smart Plate AI — Live Camera Macro Scanner Strip */}
      <DepthCard
        as="section"
        intensity={3.4}
        style={{ '--stagger': 4 } as React.CSSProperties}
        className="motion-card-enter flex flex-col justify-between gap-4 rounded-2xl border-[#34D399]/30 p-5 sm:flex-row sm:items-center sm:p-6"
      >
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#34D399]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Smart Plate AI · Camera Macro Scanner</span>
          </p>
          <h2 className="text-lg font-bold text-[#FAF8F5]">
            Snap Any Meal to Estimate Calories &amp; Macros
          </h2>
          <p className="max-w-xl text-xs leading-relaxed text-[#9CA3AF]">
            Scan Indian thalis, bowls, or shakes with live camera or photo upload and log directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <TactileButton
            glow="emerald"
            onClick={() => openSmartPlate(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2 text-xs font-bold text-[#07080B] whitespace-nowrap hover:brightness-105"
          >
            <Camera className="h-4 w-4" />
            <span>Scan Meal Camera</span>
          </TactileButton>
          <TactileButton
            glow="subtle"
            onClick={() => openSmartPlate(false)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-4 py-2 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#D6B98C]/50"
          >
            <span>Open Uploader</span>
          </TactileButton>
        </div>
      </DepthCard>

      {/* 3. Today's Image-Led Phoenix 3D Meal Slots (Day 1 · Clear Access) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#34D399]">
              <span>Day 1 · Active Today’s Curated Menu</span>
              <span className="rounded border border-[#34D399]/35 bg-[#34D399]/10 px-1.5 py-0.5 text-[9px] text-[#6EE7B7]">
                Verified Catalog
              </span>
              {nutritionValidation.ketoCarbLimitG !== null && (
                <span
                  className={`rounded border px-1.5 py-0.5 text-[9px] ${
                    nutritionValidation.isKetogenicCompliant
                      ? 'border-[#34D399]/35 bg-[#34D399]/10 text-[#6EE7B7]'
                      : 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#FDE68A]'
                  }`}
                >
                  {nutritionValidation.isKetogenicCompliant
                    ? `Keto Compliant (≤${nutritionValidation.ketoCarbLimitG}g C)`
                    : `Non-Ketogenic (${Math.round(planned.carbs_g)}g > ${nutritionValidation.ketoCarbLimitG}g C)`}
                </span>
              )}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#FAF8F5]">
              Day 1: Breakfast, Lunch, Dinner &amp; Snacks
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Tap any plate photograph to scale portions or view step-by-step preparation
          </p>
        </div>

        {nutritionValidation.planLimitationNote && (
          <div
            role="status"
            data-testid="day1-limitation-note"
            className="flex items-start gap-2.5 rounded-2xl border border-[#FBBF24]/35 bg-[#FBBF24]/[0.08] p-3.5 text-xs leading-relaxed text-[#FDE68A]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
            <span>{nutritionValidation.planLimitationNote}</span>
          </div>
        )}

        <div className="phoenix-perspective grid gap-6 md:grid-cols-2">
          {orderedMealEntries.map(({ meal, originalIdx }, idx) => {
            const catMeta = MEAL_CATEGORIES.find(c => c.key === meal.meal_type);
            const slotLabel =
              meal.meal_type === 'snack' ? 'Snacks' : catMeta?.label ?? meal.meal_type;
            const dishImage = getFoodImage(meal);
            const recipe = getFoodRecipeDetails(meal);
            const mealSource = getMealNutritionSource(meal);
            const catalogFood = meal.food_id ? FOOD_BY_ID[meal.food_id] : undefined;
            const hasQuickAddOverlay = Boolean(meal.description?.includes(' · + '));
            const scaledServingGrams = catalogFood
              ? Math.round(catalogFood.serving_grams * (meal.quantity ?? 1))
              : null;
            const sourcePill =
              mealSource === 'ai_photo_estimate'
                ? {
                    label: 'AI Photo Estimate (±15–20%)',
                    cls: 'border-[#FBBF24]/45 bg-[#07080B]/75 text-[#FDE68A]',
                  }
                : mealSource === 'manual_entry'
                ? {
                    label: 'Manual Estimate',
                    cls: 'border-white/20 bg-[#07080B]/75 text-[#CBD5E1]',
                  }
                : hasQuickAddOverlay
                ? {
                    label: 'Catalog + Quick Add',
                    cls: 'border-[#D6B98C]/40 bg-[#07080B]/75 text-[#EAD7B7]',
                  }
                : {
                    label: 'Verified Catalog',
                    cls: 'border-[#34D399]/35 bg-[#07080B]/75 text-[#6EE7B7]',
                  };
            const macroTotalG = Math.max(
              1,
              meal.protein_g + (meal.carbs_g ?? 0) + (meal.fat_g ?? 0),
            );
            const pShare = Math.round((meal.protein_g / macroTotalG) * 100);
            const cShare = Math.round(((meal.carbs_g ?? 0) / macroTotalG) * 100);
            const fShare = Math.max(0, 100 - pShare - cShare);
            const isJustLogged = justLoggedSlotIdx === originalIdx;
            const isPortionPulsing = portionPulseSlotIdx === originalIdx;
            const swapTick = swapTransitionTicks[originalIdx] ?? 0;
            const activeDepth = mealPhotoDepth?.idx === originalIdx ? mealPhotoDepth : null;
            const photoShiftX = activeDepth ? (activeDepth.x - 0.5) * -9 : 0;
            const photoShiftY = activeDepth ? (activeDepth.y - 0.5) * -7 : 0;
            const photoScale = activeDepth?.pressed ? 0.985 : activeDepth ? 1.04 : 1;

            return (
              <DepthCard
                key={`${meal.meal_type}-${originalIdx}`}
                as="article"
                intensity={4.5}
                lightSweep={idx < 2 || meal.completed}
                style={{ '--stagger': idx } as React.CSSProperties}
                className={`phoenix-tilt-card motion-card-enter group flex flex-col justify-between rounded-3xl border bg-[#0D0F14]/80 backdrop-blur-xl shadow-[0_24px_56px_-20px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.12)] transition ${
                  isJustLogged && canAnimate
                    ? 'motion-meal-log-bloom border-[#34D399]/80'
                    : meal.completed
                    ? 'border-[#34D399]/50'
                    : 'border-white/[0.12] hover:border-[#34D399]/40'
                }`}
              >
                {/* Emerald Confirmation Sweep Overlay when Logging Meal */}
                {isJustLogged && canAnimate && (
                  <div
                    aria-hidden="true"
                    className="motion-meal-log-sweep pointer-events-none absolute inset-y-0 left-0 z-30 w-1/2 bg-gradient-to-r from-transparent via-[#34D399]/28 to-transparent"
                  />
                )}

                {/* Hero Photography Composition + Studio Depth Lighting + Frosted Glass Overlay */}
                <button
                  type="button"
                  onClick={() => openMealDetail(meal, originalIdx)}
                  onPointerDown={e => {
                    if (!canAnimate) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    setMealPhotoDepth({
                      idx: originalIdx,
                      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
                      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
                      pressed: true,
                    });
                  }}
                  onPointerMove={e => {
                    if (!canAnimate) return;
                    if (e.pointerType === 'mouse' || activeDepth?.pressed) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      if (!rect.width || !rect.height) return;
                      setMealPhotoDepth({
                        idx: originalIdx,
                        x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
                        y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
                        pressed: Boolean(activeDepth?.pressed),
                      });
                    }
                  }}
                  onPointerUp={() => setMealPhotoDepth(null)}
                  onPointerCancel={() => setMealPhotoDepth(null)}
                  onMouseLeave={() => setMealPhotoDepth(null)}
                  className="relative block h-64 w-full overflow-hidden text-left touch-pan-y sm:h-72"
                >
                  <div
                    key={`swap-photo-${swapTick}-${dishImage}`}
                    className={`h-full w-full ${swapTick > 0 && canAnimate ? 'motion-dish-swap-reveal' : ''}`}
                  >
                    <div
                      className="meal-photo-depth h-full w-full"
                      style={
                        canAnimate
                          ? {
                              transform: `translate3d(${photoShiftX.toFixed(1)}px, ${photoShiftY.toFixed(1)}px, 0) scale(${photoScale})`,
                            }
                          : undefined
                      }
                    >
                      <MediaFrame
                        src={dishImage}
                        alt={`${slotLabel}: ${meal.name}`}
                        className="h-full w-full"
                        imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
                        scrim
                      />
                    </div>
                  </div>

                  {/* Studio food photography lighting & subtle obsidian depth vignette */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                    style={{
                      background: activeDepth
                        ? `radial-gradient(280px circle at ${(activeDepth.x * 100).toFixed(1)}% ${(activeDepth.y * 100).toFixed(1)}%, rgba(234, 215, 183, 0.16), rgba(16, 185, 129, 0.08) 46%, transparent 74%)`
                        : 'radial-gradient(320px circle at 24% 22%, rgba(234, 215, 183, 0.11), rgba(16, 185, 129, 0.04) 48%, transparent 75%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/30 to-[#07080B]/35"
                  />

                  {/* Top Frosted Metadata Strip */}
                  <div className="absolute left-4 right-4 top-4 z-10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-white/[0.16] bg-[#07080B]/65 px-3 py-1.5 text-xs backdrop-blur-md shadow-lg shadow-black/40">
                      <span className="font-bold text-[#EAD7B7]">{slotLabel}</span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="flex items-center gap-1 font-mono-tabular text-[#E5E7EB]">
                        <Clock className="h-3 w-3 text-[#C0C6D4]" />
                        {recipe.prepTimeMin}m
                      </span>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span
                        key={`top-qty-${meal.quantity ?? 1}`}
                        className={`font-mono-tabular ${
                          canAnimate && isPortionPulsing
                            ? 'motion-portion-tick font-bold text-[#6EE7B7]'
                            : 'text-[#D1D5DB]'
                        }`}
                      >
                        {meal.quantity ?? 1}×
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {lastSwappedMeal?.slotIdx === originalIdx && (
                        <span
                          data-testid="meal-swap-delta"
                          className="motion-card-enter rounded-xl border border-[#34D399]/50 bg-[#07080B]/85 px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold text-[#34D399] backdrop-blur-md shadow-lg"
                        >
                          Swapped {lastSwappedMeal.proteinDelta >= 0 ? `+${lastSwappedMeal.proteinDelta}` : lastSwappedMeal.proteinDelta}g P ·{' '}
                          {lastSwappedMeal.calDelta >= 0 ? `+${lastSwappedMeal.calDelta}` : lastSwappedMeal.calDelta} kcal
                        </span>
                      )}
                      <span
                        className={`rounded-xl border px-3 py-1.5 font-mono-tabular text-xs font-bold backdrop-blur-md shadow-lg shadow-black/40 transition-all duration-300 ${
                          isJustLogged
                            ? 'border-[#34D399]/80 bg-[#081A14]/90 text-[#6EE7B7] shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                            : meal.completed
                            ? 'border-[#34D399]/45 bg-[#07080B]/70 text-[#34D399]'
                            : isPortionPulsing
                            ? 'border-[#D6B98C]/60 bg-[#07080B]/80 text-[#FAF8F5]'
                            : 'border-white/[0.16] bg-[#07080B]/65 text-[#FAF8F5]'
                        }`}
                      >
                        <AnimatedNumber value={meal.calories} durationMs={380} format={v => `${v} kcal`} />
                      </span>
                    </div>
                  </div>

                  {/* Bottom Culinary Title + Glassmorphic Macro Bar */}
                  <div className="absolute inset-x-4 bottom-4 z-10 space-y-2.5">
                    <div
                      key={`swap-title-${swapTick}-${meal.name}`}
                      className={swapTick > 0 && canAnimate ? 'motion-dish-swap-reveal' : ''}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-2xl">
                          {meal.name}
                        </h3>
                        <span
                          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider backdrop-blur-md ${sourcePill.cls}`}
                        >
                          {sourcePill.label}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#D1D5DB]">
                        {meal.serving_size ?? '1 serving'}
                        {scaledServingGrams !== null ? ` (${scaledServingGrams}g)` : ''}
                      </p>
                    </div>

                    <div
                      className={`rounded-2xl border bg-[#07080B]/72 p-3 backdrop-blur-xl transition-all duration-300 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] ${
                        isPortionPulsing
                          ? 'border-[#34D399]/55 shadow-[0_14px_30px_-10px_rgba(16,185,129,0.28)]'
                          : isJustLogged
                          ? 'border-[#34D399]/65'
                          : 'border-white/[0.14]'
                      }`}
                    >
                      <div className="font-mono-tabular grid grid-cols-3 divide-x divide-white/10 text-center text-xs">
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Protein</div>
                          <div className="mt-0.5 font-bold text-[#34D399]">
                            <AnimatedNumber
                              value={meal.protein_g}
                              decimals={1}
                              durationMs={340}
                              format={v => formatWeight(v, unitSystem)}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Carbs</div>
                          <div className="mt-0.5 font-semibold text-[#EAD7B7]">
                            <AnimatedNumber
                              value={meal.carbs_g ?? 0}
                              decimals={1}
                              durationMs={340}
                              format={v => formatWeight(v, unitSystem)}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="font-sans text-[10px] text-[#9CA3AF]">Fats</div>
                          <div className="mt-0.5 font-semibold text-[#CBD5E1]">
                            <AnimatedNumber
                              value={meal.fat_g ?? 0}
                              decimals={1}
                              durationMs={340}
                              format={v => formatWeight(v, unitSystem)}
                            />
                          </div>
                        </div>
                      </div>

                      <div
                        className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10"
                        aria-hidden="true"
                      >
                        <div className="bg-[#34D399] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: `${pShare}%` }} />
                        <div className="bg-[#D6B98C] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: `${cShare}%` }} />
                        <div className="bg-[#94A3B8] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: `${fShare}%` }} />
                      </div>
                    </div>
                  </div>
                </button>

                {/* Tactile Glassmorphic Action Deck */}
                <div className="space-y-3 border-t border-white/[0.1] bg-[#0D0F14]/70 p-4 backdrop-blur-xl sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div
                      className={`flex items-center gap-1.5 rounded-xl border bg-[#07080B]/75 p-1 backdrop-blur-md transition-colors duration-300 ${
                        isPortionPulsing ? 'border-[#34D399]/55' : 'border-white/[0.12]'
                      }`}
                    >
                      <TactileButton
                        glow="none"
                        onClick={() => changeMealPortion(originalIdx, -0.5)}
                        aria-label={`Decrease portion for ${meal.name}`}
                        className="min-h-[36px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold text-[#D1D5DB] hover:bg-white/[0.06] hover:text-white"
                      >
                        -0.5×
                      </TactileButton>
                      <span
                        key={`ctrl-qty-${meal.quantity ?? 1}`}
                        className={`font-mono-tabular min-w-[34px] px-1.5 text-center text-xs font-bold ${
                          canAnimate && isPortionPulsing
                            ? 'motion-portion-tick text-[#6EE7B7]'
                            : 'text-[#FAF8F5]'
                        }`}
                      >
                        {meal.quantity ?? 1}×
                      </span>
                      <TactileButton
                        glow="none"
                        onClick={() => changeMealPortion(originalIdx, 0.5)}
                        aria-label={`Increase portion for ${meal.name}`}
                        className="min-h-[36px] rounded-lg px-2.5 font-mono-tabular text-xs font-semibold text-[#D1D5DB] hover:bg-white/[0.06] hover:text-white"
                      >
                        +0.5×
                      </TactileButton>
                    </div>

                    <TactileButton
                      glow={meal.completed ? 'subtle' : 'emerald'}
                      onClick={() => toggleMealCompleted(originalIdx)}
                      className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-all duration-300 sm:flex-initial ${
                        isJustLogged
                          ? 'scale-[1.03] border-[#6EE7B7] bg-[#34D399]/28 text-[#A7F3D0] shadow-[0_0_24px_rgba(52,211,153,0.55)]'
                          : meal.completed
                          ? 'border-[#34D399]/60 bg-[#34D399]/18 text-[#34D399] shadow-md shadow-[#34D399]/10'
                          : 'border-[#34D399]/40 bg-gradient-to-r from-[#34D399] to-[#10B981] text-[#07080B] shadow-lg shadow-[#10B981]/20 hover:brightness-105'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 transition-transform duration-300 ${
                          isJustLogged ? 'scale-125' : ''
                        }`}
                      />
                      <span>{meal.completed ? 'Logged to Diary' : `Log ${slotLabel}`}</span>
                    </TactileButton>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <TactileButton
                      glow="subtle"
                      onClick={() => {
                        setManualSlotIdx(originalIdx);
                        setQuickAddMode('add');
                        setManualForm(EMPTY_MANUAL_ENTRY);
                        setManualError(null);
                      }}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D6B98C]/35 bg-[#D6B98C]/10 px-3.5 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap backdrop-blur-md hover:border-[#D6B98C]/70 hover:bg-[#D6B98C]/20"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#D6B98C]" />
                      <span>Quick Add</span>
                    </TactileButton>
                    <TactileButton
                      glow="subtle"
                      onClick={() => {
                        setRemixSlotIdx(originalIdx);
                        setCatalogSearch('');
                        setSelectedCategory(null);
                      }}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap backdrop-blur-md hover:border-[#34D399]/50"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#D6B98C]" />
                      <span>Swap Dish</span>
                    </TactileButton>
                    <TactileButton
                      glow="none"
                      onClick={() => openMealDetail(meal, originalIdx)}
                      className="flex min-h-[42px] items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 text-xs font-semibold text-[#D1D5DB] whitespace-nowrap backdrop-blur-md hover:text-white"
                    >
                      Recipe
                    </TactileButton>
                  </div>
                </div>
              </DepthCard>
            );
          })}
        </div>
      </section>

      {/* 3.5 Weekly Meal Plan: Days 2 to 7 (CSS Blur Overlay + Centered Unlock Full Plan CTA when Free) */}
      <DepthCard
        as="section"
        intensity={2.4}
        lightSweep={false}
        className="motion-card-enter space-y-4 rounded-3xl border border-white/10 bg-[#121216] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#34D399]">
              7-Day Nutrition Blueprint · Days 2 to 7
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-white">
              Weekly Macro &amp; Meal Rotation
            </h2>
          </div>
          {!isProUnlocked && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#09090b] px-2.5 py-1 text-[11px] font-semibold text-white/75">
              <Lock className="h-3 w-3 text-[#10B981]" />
              <span>Day 1 Free · Days 2–7 Pro</span>
            </span>
          )}
        </div>

        {/* Animated 7-Day Logged Calorie & Protein Progress Chart */}
        <div
          data-testid="weekly-nutrition-chart"
          className="rounded-2xl border border-white/[0.08] bg-[#09090b]/80 p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#FAF8F5]">
              7-Day Nutrition Progress (Logged Calories &amp; Protein)
            </span>
            <span className="font-mono-tabular text-[11px] text-[#34D399]">
              Today: <AnimatedNumber value={calPct} format={v => `${v}%`} /> kcal ·{' '}
              <AnimatedNumber value={proPct} format={v => `${v}%`} /> protein
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {weeklyLoggedProgress.map(day => (
              <div key={day.key} className="space-y-1.5 text-center">
                <div className="flex h-20 items-end justify-center gap-1 rounded-xl border border-white/[0.05] bg-[#121216]/80 p-1.5">
                  <div className="relative h-full w-2 overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="motion-progress-fill absolute inset-x-0 bottom-0 h-full origin-bottom rounded-full bg-gradient-to-t from-[#059669] to-[#34D399]"
                      style={{
                        transform: `scaleY(${Math.max(0.06, day.calPct / 100)})`,
                        transition: 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    />
                  </div>
                  <div className="relative h-full w-2 overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="motion-progress-fill absolute inset-x-0 bottom-0 h-full origin-bottom rounded-full bg-gradient-to-t from-[#A3865A] to-[#EAD7B7]"
                      style={{
                        transform: `scaleY(${Math.max(0.06, day.proPct / 100)})`,
                        transition: 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    />
                  </div>
                </div>
                <div className={`text-[10px] font-semibold ${day.isToday ? 'text-[#34D399]' : 'text-[#9CA3AF]'}`}>
                  {day.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#09090b]/85 p-4">
          <div
            aria-hidden={!isProUnlocked}
            className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 transition ${
              !isProUnlocked ? 'pointer-events-none select-none opacity-80 blur-[6px]' : ''
            }`}
          >
            {weeklyPlanDaysTwoToSeven.map((dayPlan, dayIdx) => (
              <div
                key={dayPlan.dayNumber}
                style={{ '--stagger': Math.min(dayIdx, 5) } as React.CSSProperties}
                className="motion-card-enter flex flex-col justify-between rounded-xl border border-white/10 bg-[#121216] p-4 text-xs transition hover:border-[#34D399]/35"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-bold text-[#34D399]">
                      Day {dayPlan.dayNumber}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-white/75">
                      {dayPlan.calories} kcal · {dayPlan.proteinG}g P
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1.5 text-[11px] text-white/80">
                    <div className="truncate">
                      <span className="font-semibold text-white/55">B:</span>{' '}
                      {dayPlan.breakfast
                        ? `${dayPlan.breakfast.name}${dayPlan.breakfastQty !== 1 ? ` (${dayPlan.breakfastQty}×)` : ''}`
                        : 'No safe catalog item for restrictions'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold text-white/55">L:</span>{' '}
                      {dayPlan.lunch
                        ? `${dayPlan.lunch.name}${dayPlan.lunchQty !== 1 ? ` (${dayPlan.lunchQty}×)` : ''}`
                        : 'No safe catalog item for restrictions'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold text-white/55">D:</span>{' '}
                      {dayPlan.dinner
                        ? `${dayPlan.dinner.name}${dayPlan.dinnerQty !== 1 ? ` (${dayPlan.dinnerQty}×)` : ''}`
                        : 'No safe catalog item for restrictions'}
                    </div>
                    <div className="truncate">
                      <span className="font-semibold text-white/55">S:</span>{' '}
                      {dayPlan.snack
                        ? `${dayPlan.snack.name}${dayPlan.snackQty !== 1 ? ` (${dayPlan.snackQty}×)` : ''}`
                        : 'No safe catalog item for restrictions'}
                    </div>
                  </div>
                  {dayPlan.limitationNote && (
                    <p className="mt-2 text-[10px] leading-snug text-[#FDE68A]/85">
                      {dayPlan.isKetogenicCompliant === false
                        ? `Non-ketogenic: ${dayPlan.carbsG}g C exceeds ≤${dayPlan.ketoCarbLimitG}g cap (${dayPlan.calories} kcal · ${dayPlan.proteinG}g P).`
                        : `Catalog bound: ${dayPlan.calories} kcal · ${dayPlan.proteinG}g P under active filters.`}
                    </p>
                  )}
                </div>

                {isProUnlocked && (
                  <TactileButton
                    glow="subtle"
                    disabled={dayPlan.meals.length === 0}
                    onClick={() => {
                      onUpdateNutrition({
                        ...nutritionLog,
                        meals: dayPlan.meals.map(m => ({ ...m })),
                      });
                    }}
                    className="mt-3 min-h-[34px] rounded-lg border border-[#10B981]/40 bg-[#10B981]/12 px-3 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/20 disabled:opacity-40"
                  >
                    Load Day {dayPlan.dayNumber} Menu
                  </TactileButton>
                )}
              </div>
            ))}
          </div>

          {!isProUnlocked && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#09090b]/45 p-5 text-center">
              <div className="max-w-sm space-y-3 rounded-2xl border border-white/15 bg-[#121216]/95 p-5 shadow-2xl">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#10B981]/40 bg-[#10B981]/15">
                  <Lock className="h-4 w-4 text-[#34D399]" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    Days 2 to 7 Meal Plan Locked
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-white/75">
                    Day 1 is unlocked above. Start your 3-day free trial (₹299/month or ₹1,999/year) to reveal all 7 days of Indian &amp; macro-balanced meals.
                  </p>
                </div>
                <TactileButton
                  glow="emerald"
                  onClick={() =>
                    onOpenPaywall(
                      'Unlock Days 2 to 7 of your 7-day personalized Fuel meal plan with Pro.',
                    )
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-extrabold text-[#09090b] shadow-lg shadow-[#10B981]/25 hover:brightness-105"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Unlock Full Plan</span>
                </TactileButton>
              </div>
            </div>
          )}
        </div>
      </DepthCard>

      {/* 3.6 Indian Kitchen Macro Converter */}
      <DepthCard
        as="section"
        aria-label="Indian Kitchen Macro Converter"
        intensity={2.6}
        lightSweep={kitchenConversion.items.length > 0}
        className="motion-card-enter space-y-5 rounded-3xl border border-white/10 bg-[#121216] p-5 sm:p-7"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#34D399]">
              Home Pantry Translator
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-white sm:text-2xl">
              Indian Kitchen Macro Converter
            </h2>
            <p className="mt-1 text-xs text-white/75">
              Enter ingredients you have at home to compute exact per-item protein, carbs, fats, and calories for your goal.
            </p>
          </div>

          <div
            role="group"
            aria-label="Select kitchen converter goal"
            className="flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-[#09090b] p-1"
          >
            {(
              [
                { key: 'fat_loss', label: 'Fat Loss' },
                { key: 'muscle_gain', label: 'Muscle Gain' },
              ] as const
            ).map(g => (
              <TactileButton
                key={g.key}
                glow={kitchenGoal === g.key ? 'emerald' : 'none'}
                aria-pressed={kitchenGoal === g.key}
                onClick={() => setKitchenGoal(g.key)}
                className={`min-h-[36px] rounded-lg px-3.5 text-xs font-bold whitespace-nowrap ${
                  kitchenGoal === g.key
                    ? 'bg-[#10B981] text-[#09090b]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {g.label}
              </TactileButton>
            ))}
          </div>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            setKitchenSubmittedText(kitchenInput);
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <input
            type="text"
            value={kitchenInput}
            onChange={e => setKitchenInput(e.target.value)}
            placeholder="Enter ingredients at home"
            aria-label="Enter ingredients at home"
            className="min-h-[46px] flex-1 rounded-xl border border-white/15 bg-[#09090b] px-4 text-sm text-white placeholder-white/40 outline-none focus:border-[#10B981]"
          />
          <TactileButton
            type="submit"
            glow="emerald"
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 text-xs font-extrabold text-[#09090b] whitespace-nowrap shadow-lg shadow-[#10B981]/20 hover:brightness-105"
          >
            <UtensilsCrossed className="h-4 w-4" />
            <span>Calculate Macros</span>
          </TactileButton>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-white/55">Try staples (eggs, roti, rice, dal, paneer, chicken, milk, oats):</span>
          {[
            '3 eggs, 2 rotis, 100g paneer, dal',
            '150g chicken, 1 katori rice, 250ml milk',
            '50g oats, 250ml milk, 2 eggs',
          ].map(preset => (
            <TactileButton
              key={preset}
              glow="subtle"
              onClick={() => {
                setKitchenInput(preset);
                setKitchenSubmittedText(preset);
              }}
              className="min-h-[28px] rounded-lg border border-white/10 bg-[#09090b] px-2.5 text-white/75 hover:border-[#10B981]/50 hover:text-white"
            >
              {preset}
            </TactileButton>
          ))}
        </div>

        {kitchenConversion.items.length > 0 ? (
          <div className="space-y-4">
            {/* Approximate Total Protein, Carbs, Fat, and Calories Summary */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="motion-card-enter rounded-xl border border-[#10B981]/30 bg-[#09090b] px-3.5 py-2.5" style={{ '--stagger': 0 } as React.CSSProperties}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Protein</p>
                <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#34D399]">
                  <AnimatedNumber value={kitchenConversion.totals.proteinG} decimals={1} durationMs={380} format={v => `${v}g`} />
                </p>
              </div>
              <div className="motion-card-enter rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5" style={{ '--stagger': 1 } as React.CSSProperties}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Carbs</p>
                <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-white">
                  <AnimatedNumber value={kitchenConversion.totals.carbsG} decimals={1} durationMs={380} format={v => `${v}g`} />
                </p>
              </div>
              <div className="motion-card-enter rounded-xl border border-white/10 bg-[#09090b] px-3.5 py-2.5" style={{ '--stagger': 2 } as React.CSSProperties}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Fat</p>
                <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-white">
                  <AnimatedNumber value={kitchenConversion.totals.fatG} decimals={1} durationMs={380} format={v => `${v}g`} />
                </p>
              </div>
              <div className="motion-card-enter rounded-xl border border-[#10B981]/30 bg-[#09090b] px-3.5 py-2.5" style={{ '--stagger': 3 } as React.CSSProperties}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Calories</p>
                <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-[#34D399]">
                  <AnimatedNumber value={kitchenConversion.totals.calories} durationMs={380} format={v => `${v} kcal`} />
                </p>
              </div>
            </div>

            {/* Structured Indian Meal Breakdown Table */}
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#09090b]">
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-white/60">
                    <th className="px-4 py-3">Ingredient &amp; Serving</th>
                    <th className="px-3 py-3 text-right text-[#34D399]">Protein</th>
                    <th className="px-3 py-3 text-right">Carbs</th>
                    <th className="px-3 py-3 text-right">Fats</th>
                    <th className="px-4 py-3 text-right text-white">Calories</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {kitchenConversion.items.map(item => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{item.name}</div>
                        <div className="text-[11px] text-white/60">{item.servingLabel}</div>
                      </td>
                      <td className="font-mono-tabular px-3 py-3 text-right font-bold text-[#34D399]">
                        {item.proteinG}g
                      </td>
                      <td className="font-mono-tabular px-3 py-3 text-right text-white/85">
                        {item.carbsG}g
                      </td>
                      <td className="font-mono-tabular px-3 py-3 text-right text-white/85">
                        {item.fatG}g
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-bold text-white">
                        {item.calories} kcal
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#10B981]/35 bg-[#10B981]/10 text-xs font-extrabold">
                    <td className="px-4 py-3 text-white">
                      Total Meal Breakdown ({kitchenConversion.proteinCaloriePct}% protein cals)
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right text-[#34D399]">
                      {kitchenConversion.totals.proteinG}g
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right text-white">
                      {kitchenConversion.totals.carbsG}g
                    </td>
                    <td className="font-mono-tabular px-3 py-3 text-right text-white">
                      {kitchenConversion.totals.fatG}g
                    </td>
                    <td className="font-mono-tabular px-4 py-3 text-right text-[#34D399]">
                      {kitchenConversion.totals.calories} kcal
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Goal-Specific Adjustment Note */}
            <div className="rounded-xl border border-white/10 bg-[#09090b] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#34D399]">
                  {kitchenGoal === 'fat_loss' ? 'Fat Loss Optimization' : 'Muscle Gain Optimization'} ·{' '}
                  {kitchenConversion.goalHeadline}
                </span>
                <span className="font-mono-tabular text-[11px] text-white/65">
                  P:{kitchenConversion.totals.proteinG}g · C:{kitchenConversion.totals.carbsG}g · F:{kitchenConversion.totals.fatG}g
                </span>
              </div>
              <ul className="mt-2 space-y-1 text-white/80">
                {kitchenConversion.goalActionTips.map((tip, idx) => (
                  <li key={idx}>• {tip}</li>
                ))}
              </ul>
            </div>

            {!IS_FREE_BETA_MODE && !isProUnlocked && (
              <TactileButton
                glow="subtle"
                onClick={() =>
                  onOpenPaywall(
                    'Unlock your full 7-day custom Indian diet built around your kitchen staples and Fat Loss / Muscle Gain goals.',
                  )
                }
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#10B981]/45 bg-[#10B981]/15 px-5 text-xs font-extrabold text-[#34D399] hover:bg-[#10B981]/25 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 text-[#10B981]" />
                <span>Unlock Full 7-Day Custom Indian Diet</span>
              </TactileButton>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#09090b] p-4 text-xs text-white/65">
            Enter comma-separated ingredients (for example: <strong className="text-white">3 eggs, 2 rotis, 100g paneer, dal</strong>) to see exact macro totals.
          </div>
        )}
      </DepthCard>

      {/* 4. AI-Powered Meal Recommendations & AI Fuel Coach Indicator */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D6B98C]" />
            <h2 className="text-xl font-bold capitalize text-[#FAF8F5]">
              AI Picks For Your {profile.goal.replace('_', ' ')} Goal
            </h2>
          </div>
          <p className="text-xs text-[#9CA3AF]">
            Matched to <span className="capitalize text-[#D1D5DB]">{profile.dietary_preference.replace('_', ' ')}</span> preferences
          </p>
        </div>

        {/* Subtle Animated AI Fuel Coach Response Indicator */}
        <div
          data-testid="ai-fuel-coach-indicator"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34D399]/25 bg-[#0D0F14]/85 px-4 py-3 text-xs backdrop-blur-md"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-6 items-end gap-1 px-1" aria-hidden="true">
              <span className="motion-emerald-breathe h-3 w-1 rounded-full bg-[#34D399]" />
              <span
                className="motion-emerald-breathe h-4.5 w-1 rounded-full bg-[#6EE7B7]"
                style={{ animationDelay: '240ms' }}
              />
              <span
                className="motion-emerald-breathe h-2.5 w-1 rounded-full bg-[#10B981]"
                style={{ animationDelay: '480ms' }}
              />
            </div>
            <div>
              <span className="font-bold text-[#34D399]">AI Fuel Coach</span>
              <span className="mx-1.5 text-white/30">·</span>
              <span className="text-[#D1D5DB]">
                {proteinRemaining > 0
                  ? `${proteinRemaining}g protein and ${caloriesRemaining} kcal remaining today — prioritized top protein-dense dishes below.`
                  : hydrationMet
                  ? 'Daily protein & hydration goals hit — balanced recovery options queued below.'
                  : `${caloriesRemaining} kcal left today; keep fluids steady toward your hydration goal.`}
              </span>
            </div>
          </div>
          <span className="rounded border border-[#34D399]/30 bg-[#34D399]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
            Verified Catalog Picks
          </span>
        </div>

        <div className="phoenix-perspective grid gap-5 md:grid-cols-3">
          {aiRecommendedFoods.map((food, idx) => (
            <DepthCard
              key={food.id}
              intensity={4.2}
              lightSweep={true}
              style={{ '--stagger': idx } as React.CSSProperties}
              className="motion-card-enter group overflow-hidden rounded-2xl transition hover:border-[#34D399]/40"
            >
              <button
                type="button"
                onClick={() => openFoodDetail(food)}
                className="motion-btn-tactile w-full text-left"
              >
                <div className="relative h-52 w-full">
                  <MediaFrame
                    src={getFoodImage(food)}
                    alt={food.name}
                    className="h-full w-full"
                    imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
                    scrim
                  />
                  <div className="font-mono-tabular absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between rounded-xl border border-white/[0.12] bg-[#07080B]/75 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
                    <span className="text-[#34D399]">
                      <AnimatedNumber value={food.protein_g} durationMs={360} format={v => `${v}g protein`} />
                    </span>
                    <span className="text-white">
                      <AnimatedNumber value={food.calories} durationMs={360} format={v => `${v} kcal`} />
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-xs font-medium text-[#D6B98C]">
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
      <DepthCard
        as="section"
        intensity={2.4}
        lightSweep={false}
        className="phoenix-surface motion-card-enter space-y-6 rounded-3xl p-5 sm:p-8"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">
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
              <TactileButton
                key={tab.key}
                glow={shakeBarTab === tab.key ? 'subtle' : 'none'}
                onClick={() => setShakeBarTab(tab.key)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  shakeBarTab === tab.key
                    ? 'bg-[#D6B98C] text-[#07080B]'
                    : 'border border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {tab.label}
              </TactileButton>
            ))}
          </div>
        </div>

        <div key={shakeBarTab} className="motion-screen-enter grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {shakesAndSmoothies.map((drink, idx) => (
            <DepthCard
              key={drink.id}
              intensity={4}
              lightSweep={idx < 3}
              style={{ '--stagger': Math.min(idx, 5) } as React.CSSProperties}
              className="motion-card-enter group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0D0F14]"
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
                    imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
                    scrim
                  />
                  <div className="font-mono-tabular absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#34D399]">
                      <AnimatedNumber value={drink.protein_g} durationMs={340} format={v => `${v}g P`} />
                    </span>
                    <span className="text-white">
                      <AnimatedNumber value={drink.calories} durationMs={340} format={v => `${v} kcal`} />
                    </span>
                  </div>
                </div>
                <div className="p-4 pb-2">
                  <h3 className="text-sm font-bold leading-snug text-[#FAF8F5]">{drink.name}</h3>
                </div>
              </button>

              <div className="flex gap-2 p-4 pt-2">
                <TactileButton
                  glow="emerald"
                  onClick={() => replaceMealWithFood('snack', drink, 1, false)}
                  className="min-h-[40px] flex-1 rounded-xl border border-white/10 bg-[#13161E] px-2.5 text-xs font-semibold text-[#FAF8F5] whitespace-nowrap hover:border-[#34D399]/60"
                >
                  Set Snack
                </TactileButton>
                <TactileButton
                  glow="none"
                  onClick={() => openFoodDetail(drink)}
                  className="min-h-[40px] rounded-xl border border-white/10 px-3 text-xs font-medium text-[#9CA3AF] hover:text-white"
                >
                  Recipe
                </TactileButton>
              </div>
            </DepthCard>
          ))}
        </div>
      </DepthCard>

      {/* 6. Meal Discovery Section */}
      <section id="celebrity-fuel-discovery" className="space-y-5 scroll-mt-20">
        {celebrityInspiration && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34D399]/35 bg-[#34D399]/10 px-4 py-3 text-xs text-[#D1FAE5]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[#34D399]" />
              <span>
                Filtered for <strong>{celebrityInspiration.name}</strong>’s meal focus ({celebrityInspiration.dietaryStyle}).
              </span>
            </div>
            {onClearCelebrityInspiration && (
              <TactileButton
                glow="none"
                onClick={() => {
                  setDiscoveryFilter('all');
                  onClearCelebrityInspiration();
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#A7F3D0] hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear Filter</span>
              </TactileButton>
            )}
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">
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
              className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0D0F14] py-2.5 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#D6B98C]"
            />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {DISCOVERY_FILTERS.map(f => (
            <TactileButton
              key={f.key}
              glow={discoveryFilter === f.key ? 'subtle' : 'none'}
              onClick={() => {
                setDiscoveryFilter(f.key);
                setShowAllDiscovery(false);
              }}
              className={`min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                discoveryFilter === f.key
                  ? 'bg-[#D6B98C] text-[#07080B]'
                  : 'border border-white/10 bg-[#0D0F14] text-[#9CA3AF] hover:text-white'
              }`}
            >
              {f.label}
            </TactileButton>
          ))}
        </div>

        {discoveryFoods.length > 0 ? (
          <div key={discoveryFilter} className="motion-screen-enter space-y-6">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {discoveryFoods.map((food, idx) => {
                const recipe = getFoodRecipeDetails(food);
                return (
                  <DepthCard
                    key={food.id}
                    as="article"
                    intensity={4.2}
                    lightSweep={idx < 3}
                    style={{ '--stagger': Math.min(idx, 5) } as React.CSSProperties}
                    className="motion-card-enter group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#0D0F14]"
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
                          imgClassName="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                          scrim
                        />
                        <div className="absolute bottom-3 left-4 right-4 z-10 flex items-center justify-between text-xs text-white">
                          <span className="font-semibold text-[#EAD7B7]">
                            {food.vegetarian ? 'Vegetarian' : 'Non-Veg'} · {recipe.prepTimeMin}m
                          </span>
                          <span className="font-mono-tabular font-bold">
                            <AnimatedNumber value={food.calories} durationMs={340} format={v => `${v} kcal`} />
                          </span>
                        </div>
                      </div>

                      <div className="p-5 pb-3">
                        <h3 className="text-base font-bold text-[#FAF8F5]">{food.name}</h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {food.description}
                        </p>
                        <div className="font-mono-tabular mt-3 flex gap-3 text-xs text-[#D1D5DB]">
                          <span className="font-semibold text-[#34D399]">
                            P <AnimatedNumber value={food.protein_g} durationMs={320} format={v => `${v}g`} />
                          </span>
                          <span className="text-[#9CA3AF]">C {food.carbs_g}g</span>
                          <span className="text-[#9CA3AF]">F {food.fat_g}g</span>
                        </div>
                      </div>
                    </button>

                    <div className="flex gap-2 border-t border-white/[0.06] px-5 py-3.5">
                      <TactileButton
                        glow="emerald"
                        onClick={() => openFoodDetail(food)}
                        className="min-h-[44px] flex-1 rounded-xl bg-[#13161E] px-3 text-xs font-semibold text-[#FAF8F5] hover:bg-[#34D399] hover:text-[#07080B]"
                      >
                        View Recipe &amp; Add to Diary
                      </TactileButton>
                    </div>
                  </DepthCard>
                );
              })}
            </div>

            {allFilteredDiscovery.length > 12 && (
              <div className="flex justify-center">
                <TactileButton
                  glow="subtle"
                  onClick={() => setShowAllDiscovery(v => !v)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0D0F14] px-6 text-xs font-semibold text-[#FAF8F5] hover:border-[#D6B98C]/60 hover:text-white"
                >
                  <span>
                    {showAllDiscovery
                      ? 'Show Top 12 Featured Dishes'
                      : `Explore All ${allFilteredDiscovery.length} Matching Dishes`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#D6B98C] transition-transform duration-200 ${
                      showAllDiscovery ? 'rotate-180' : ''
                    }`}
                  />
                </TactileButton>
              </div>
            )}
          </div>
        ) : (
          <div className="motion-screen-enter rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-8 text-center">
            <div className="relative mx-auto flex h-12 w-12 items-center justify-center">
              <div className="motion-emerald-breathe absolute inset-0 rounded-2xl border border-[#34D399]/35 bg-[#10B981]/10" />
              <UtensilsCrossed className="relative z-10 h-5 w-5 text-[#34D399]" />
            </div>
            <p className="mt-3 text-sm font-medium text-[#FAF8F5]">No matching dishes found</p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Try clearing your filter or searching another Indian or macro-friendly staple.
            </p>
            <TactileButton
              glow="emerald"
              onClick={() => {
                setDiscoveryFilter('all');
                setDiscoverySearch('');
                setShowAllDiscovery(false);
              }}
              className="mt-4 min-h-[44px] rounded-xl border border-white/15 bg-[#13161E] px-5 text-xs font-semibold text-[#34D399] hover:border-[#34D399]/50"
            >
              Reset Filters
            </TactileButton>
          </div>
        )}
      </section>
      </div>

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
          if (!detailTarget) return false;
          const sourceFood =
            detailTarget.kind === 'food'
              ? detailTarget.food
              : detailTarget.meal.food_id
              ? FOOD_BY_ID[detailTarget.meal.food_id]
              : undefined;

          if (sourceFood) {
            const ok = replaceMealWithFood(detailSlot, sourceFood, detailPortion, true);
            return ok;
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
              return false;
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
            triggerLoggedConfirm(slotIdxToUpdate);
          }
          return true;
        }}
      />

      {/* Remix & Catalog Browser Modal */}
      {remixSlotIdx !== null && activeRemixMeal && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm ${
            closingModal === 'remix' ? 'motion-modal-backdrop-exit' : 'motion-modal-backdrop'
          }`}
        >
          <div
            className={`phoenix-surface max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0D0F14] p-6 ${
              closingModal === 'remix' ? 'motion-modal-panel-exit' : 'motion-modal-panel'
            }`}
          >
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
              <div>
                <p className="text-xs font-medium capitalize text-[#D6B98C]">
                  Remix {activeRemixMeal.meal_type}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#FAF8F5]">
                  Replacing {activeRemixMeal.name}
                </h3>
              </div>
              <TactileButton
                glow="none"
                onClick={() => closeActiveModal('remix', () => setRemixSlotIdx(null))}
                aria-label="Close remix modal"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </TactileButton>
            </div>

            {activeSourceFood && (
              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#9CA3AF]">Remix Goal</div>
                  <div className="font-mono-tabular text-[11px] text-[#34D399]">
                    Remaining target for slot: {remixRemainingCalBudget} kcal · {remixRemainingProBudget}g P
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {REMIX_GOALS.map(g => (
                    <TactileButton
                      key={g.key}
                      glow={remixGoal === g.key ? 'emerald' : 'none'}
                      onClick={() => setRemixGoal(g.key)}
                      className={`min-h-[56px] rounded-xl border p-3 text-left transition ${
                        remixGoal === g.key
                          ? 'border-[#10B981] bg-[#10B981]/15 text-white'
                          : 'border-white/10 bg-[#13161E] text-[#9CA3AF]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{g.label}</div>
                      <div className="text-[11px] opacity-75">{g.hint}</div>
                    </TactileButton>
                  ))}
                </div>

                {smartRemixOptions.length > 0 ? (
                  <div key={remixGoal} className="motion-screen-enter grid gap-2.5 sm:grid-cols-2">
                    {smartRemixOptions.slice(0, 6).map((opt, optIdx) => {
                      const option = opt.food;
                      const qty = opt.recommendedQuantity;
                      const currentQty = activeRemixMeal?.quantity ?? 1;
                      const estCostInr = Math.round(getFoodCostInr(option) * qty);
                      const remixMeta = getMealRemixNutritionMeta(
                        activeSourceFood,
                        option,
                        estCostInr,
                        nutritionLog.protein_target_g,
                        currentQty,
                        qty,
                      );
                      const delta = remixMeta.delta;
                      const carbDiff =
                        Math.round((option.carbs_g * qty - (activeSourceFood.carbs_g ?? 0) * currentQty) * 10) / 10;
                      const fatDiff =
                        Math.round((option.fat_g * qty - (activeSourceFood.fat_g ?? 0) * currentQty) * 10) / 10;
                      return (
                        <TactileButton
                          key={option.id}
                          glow="subtle"
                          style={{ '--stagger': optIdx } as React.CSSProperties}
                          onClick={() => replaceSlotIndexWithFood(remixSlotIdx, option, qty)}
                          className="motion-card-enter group flex items-center gap-3 rounded-xl border border-white/10 bg-[#13161E] p-3 text-left transition hover:border-[#34D399]/60"
                        >
                          <MediaFrame
                            src={getFoodImage(option)}
                            alt={option.name}
                            className="h-14 w-14 shrink-0 rounded-lg shadow-md shadow-black/50"
                            imgClassName="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-[#FAF8F5]">
                                {option.name}
                                {qty !== 1 ? ` (${qty}×)` : ''}
                              </span>
                              <span className="font-mono-tabular shrink-0 text-xs font-semibold text-[#34D399]">
                                {opt.scaledProteinG}g P · ₹{estCostInr}
                              </span>
                            </div>
                            <div className="font-mono-tabular mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-[#9CA3AF]">
                              <span>
                                {opt.scaledCalories} kcal ({delta.calories >= 0 ? `+${delta.calories}` : delta.calories})
                              </span>
                              <span className={delta.protein_g >= 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                                P {delta.protein_g >= 0 ? `+${delta.protein_g}` : delta.protein_g}g
                              </span>
                              <span>
                                C {carbDiff >= 0 ? `+${carbDiff}` : carbDiff}g
                              </span>
                              <span>
                                F {fatDiff >= 0 ? `+${fatDiff}` : fatDiff}g
                              </span>
                            </div>
                            <div
                              className={`mt-1 text-[11px] font-medium ${
                                opt.fitsDailyTargets || remixMeta.adequacyTone === 'emerald'
                                  ? 'text-[#34D399]'
                                  : remixMeta.adequacyTone === 'amber'
                                  ? 'text-[#FBBF24]'
                                  : 'text-[#EAD7B7]'
                              }`}
                            >
                              {opt.fitLabel}
                              {remixMeta.isBudgetFriendly ? ' · Value pick' : ''}
                            </div>
                          </div>
                        </TactileButton>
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
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] py-2 pl-10 pr-4 text-sm text-[#FAF8F5] placeholder-[#6B7280] outline-none focus:border-[#D6B98C]"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <TactileButton
                  glow="none"
                  onClick={() => setSelectedCategory(null)}
                  className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                    selectedCategory === null
                      ? 'bg-[#D6B98C] text-[#07080B]'
                      : 'bg-[#13161E] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  All
                </TactileButton>
                {FOOD_CATEGORIES.map(cat => (
                  <TactileButton
                    key={cat.key}
                    glow="none"
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                      selectedCategory === cat.key
                        ? 'bg-[#D6B98C] text-[#07080B]'
                        : 'bg-[#13161E] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </TactileButton>
                ))}
              </div>

              <div className="grid max-h-60 gap-2 overflow-y-auto sm:grid-cols-2">
                {catalogOptions.map((food, catIdx) => {
                  const recQty = recommendSwapQuantity(
                    food,
                    remixRemainingCalBudget,
                    remixRemainingProBudget,
                    remixIsLowProteinCap,
                    remixRemainingCarbBudget,
                  );
                  const estCostInr = Math.round(getFoodCostInr(food) * recQty);
                  return (
                    <TactileButton
                      key={food.id}
                      glow="subtle"
                      style={{ '--stagger': Math.min(catIdx, 5) } as React.CSSProperties}
                      onClick={() => replaceSlotIndexWithFood(remixSlotIdx, food, recQty)}
                      className="motion-card-enter group flex items-center gap-3 rounded-xl border border-white/10 bg-[#13161E] p-2.5 text-left transition hover:border-[#34D399]/60"
                    >
                      <MediaFrame
                        src={getFoodImage(food)}
                        alt={food.name}
                        className="h-12 w-12 shrink-0 rounded-lg shadow-sm shadow-black/50"
                        imgClassName="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#FAF8F5]">
                          {food.name}
                          {recQty !== 1 ? ` (${recQty}×)` : ''}
                        </div>
                        <div className="font-mono-tabular mt-0.5 text-xs text-[#9CA3AF]">
                          {Math.round(food.calories * recQty)} kcal · {Math.round(food.protein_g * recQty)}g P · ₹{estCostInr}
                        </div>
                      </div>
                    </TactileButton>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add / Custom Calorie Entry Modal */}
      {manualSlotIdx !== null && (() => {
        const activeSlotMeal = nutritionLog.meals[manualSlotIdx];
        const activeSlotType = (activeSlotMeal?.meal_type as MealSlot) ?? 'snack';
        const activeSlotLabel =
          activeSlotType === 'snack'
            ? 'Snacks'
            : MEAL_CATEGORIES.find(c => c.key === activeSlotType)?.label ?? activeSlotType;
        return (
          <div
            className={`fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm ${
              closingModal === 'manual' ? 'motion-modal-backdrop-exit' : 'motion-modal-backdrop'
            }`}
          >
            <form
              onSubmit={submitManualMeal}
              className={`phoenix-surface w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-[#0D0F14]/95 p-6 backdrop-blur-xl shadow-[0_28px_64px_-20px_rgba(0,0,0,0.95)] ${
                closingModal === 'manual' ? 'motion-modal-panel-exit' : 'motion-modal-panel'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#D6B98C]">
                    Quick Add · {activeSlotLabel}
                  </p>
                  <h3 className="text-lg font-bold text-[#FAF8F5]">
                    {quickAddMode === 'add' ? 'Quick Calorie & Macro Entry' : 'Replace Slot Dish'}
                  </h3>
                </div>
                <TactileButton
                  glow="none"
                  onClick={() => closeActiveModal('manual', () => setManualSlotIdx(null))}
                  aria-label="Close Quick Add"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </TactileButton>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#07080B]/70 p-1">
                <TactileButton
                  glow="none"
                  onClick={() => setQuickAddMode('add')}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                    quickAddMode === 'add'
                      ? 'bg-[#D6B98C] text-[#07080B] shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Add to Slot
                </TactileButton>
                <TactileButton
                  glow="none"
                  onClick={() => setQuickAddMode('replace')}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                    quickAddMode === 'replace'
                      ? 'bg-[#D6B98C] text-[#07080B] shadow-sm'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  Replace Dish
                </TactileButton>
              </div>

              {/* One-tap quick calorie presets */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#9CA3AF]">
                  One-Tap Calorie Presets
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[100, 200, 350, 500].map(preset => (
                    <TactileButton
                      key={preset}
                      glow={manualForm.calories === String(preset) ? 'emerald' : 'none'}
                      onClick={() =>
                        setManualForm(prev => ({ ...prev, calories: String(preset) }))
                      }
                      className={`min-h-[38px] rounded-xl border font-mono-tabular text-xs font-semibold transition ${
                        manualForm.calories === String(preset)
                          ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                          : 'border-white/10 bg-[#13161E] text-[#D1D5DB] hover:border-[#D6B98C]/50'
                      }`}
                    >
                      +{preset}
                    </TactileButton>
                  ))}
                </div>
              </div>

              {manualError && (
                <div className="rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]">
                  {manualError}
                </div>
              )}

              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Calories / serving *</label>
                    <input
                      type="number"
                      value={manualForm.calories}
                      onChange={e => setManualForm({ ...manualForm, calories: e.target.value })}
                      placeholder="250"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 font-mono-tabular text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Servings (0.5 - 4)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={manualForm.servings}
                      onChange={e => setManualForm({ ...manualForm, servings: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 font-mono-tabular text-[#FAF8F5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">
                    Food / Item Name {quickAddMode === 'add' ? '(optional)' : '*'}
                  </label>
                  <input
                    type="text"
                    value={manualForm.name}
                    onChange={e => setManualForm({ ...manualForm, name: e.target.value })}
                    placeholder={
                      quickAddMode === 'add'
                        ? 'e.g. Protein Coffee, Almonds, Banana'
                        : 'e.g. Homemade Chicken Bowl'
                    }
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 text-[#FAF8F5]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Protein (g)</label>
                    <input
                      type="number"
                      value={manualForm.protein}
                      onChange={e => setManualForm({ ...manualForm, protein: e.target.value })}
                      placeholder="0"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 font-mono-tabular text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Carbs (g)</label>
                    <input
                      type="number"
                      value={manualForm.carbs}
                      onChange={e => setManualForm({ ...manualForm, carbs: e.target.value })}
                      placeholder="0"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 font-mono-tabular text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Fat (g)</label>
                    <input
                      type="number"
                      value={manualForm.fat}
                      onChange={e => setManualForm({ ...manualForm, fat: e.target.value })}
                      placeholder="0"
                      className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 font-mono-tabular text-[#FAF8F5]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">
                    Notes / Ingredients (optional)
                  </label>
                  <input
                    type="text"
                    value={manualForm.ingredients}
                    onChange={e => setManualForm({ ...manualForm, ingredients: e.target.value })}
                    placeholder="chicken breast, rice, avocado"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#13161E] px-3 text-[#FAF8F5]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <TactileButton
                  glow="none"
                  onClick={() => closeActiveModal('manual', () => setManualSlotIdx(null))}
                  className="min-h-[44px] rounded-xl border border-white/10 px-4 py-2 text-sm text-[#9CA3AF] hover:text-white"
                >
                  Cancel
                </TactileButton>
                <TactileButton
                  type="submit"
                  glow="emerald"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#10B981] px-5 py-2 text-sm font-bold text-[#07080B] whitespace-nowrap transition hover:brightness-105"
                >
                  <Plus className="h-4 w-4" />
                  <span>{quickAddMode === 'add' ? `Add to ${activeSlotLabel}` : 'Save Custom Meal'}</span>
                </TactileButton>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Smart Plate AI Camera & Macro Estimation Modal */}
      {showSmartPlate && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 backdrop-blur-sm sm:p-6 ${
            closingModal === 'smartPlate' ? 'motion-modal-backdrop-exit' : 'motion-modal-backdrop'
          }`}
        >
          <div
            className={`phoenix-surface max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl p-4 sm:p-6 ${
              closingModal === 'smartPlate' ? 'motion-modal-panel-exit' : 'motion-modal-panel'
            }`}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6B98C]">
                  Nutrition Scanner · Smart Plate AI
                </p>
                <h2 className="text-lg font-extrabold text-[#FAF8F5]">
                  Camera Meal Macro Estimator
                </h2>
              </div>
              <TactileButton
                glow="none"
                onClick={() => closeActiveModal('smartPlate', () => setShowSmartPlate(false))}
                aria-label="Close Smart Plate AI scanner"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] transition hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </TactileButton>
            </div>

            <SmartPlatePanel
              dietaryPreference={profile.dietary_preference}
              allergies={combinedFoodPreferences}
              goal={profile.goal}
              autoStartCamera={smartPlateAutoCamera}
              onLogAnalyzedMeal={handleSmartPlateLog}
            />
          </div>
        </div>
      )}

      <AchievementCelebration achievement={activeAchievement} />
    </>
  );
};
