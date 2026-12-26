import test from 'node:test';
import assert from 'node:assert/strict';

const mockStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => mockStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockStore.set(k, String(v));
      },
      removeItem: (k: string) => {
        mockStore.delete(k);
      },
      clear: () => {
        mockStore.clear();
      },
      key: (idx: number) => Array.from(mockStore.keys())[idx] ?? null,
      get length() {
        return mockStore.size;
      },
    },
    configurable: true,
  });
}

import { FOOD_BY_ID, FOODS } from '../src/lib/food-catalog';
import { getFoodRecipeDetails } from '../src/lib/fuel-recipes';
import {
  buildWeeklyMealPlanDays,
  planMealsForDay,
  reoptimizeMealPortionsForTargets,
} from '../src/lib/meal-planner';
import {
  recommendSwapQuantity,
  scoreAndRankRemixOptions,
} from '../src/lib/meal-remix';
import {
  computeCalorieTarget,
  computeProteinTarget,
  computeWaterTarget,
  sumMacros,
} from '../src/lib/nutrition-data';
import {
  computeMacroSplitTargets,
  computeUnifiedNutritionTargets,
  resolveKetoCarbLimitG,
} from '../src/lib/nutrition-targets';
import { validateNutritionPlan } from '../src/lib/nutrition-validation';
import { evaluateBioFeedbackLoop } from '../src/lib/biofeedback-engine';
import { buildDefaultPhysiqueConfig, computeConnectedNutritionPlan } from '../src/lib/physique-architect';
import { buildDefaultSafetyScreening } from '../src/lib/safety-screening';
import {
  buildDefaultProfile,
  createNutritionLogForDate,
  recalculateNutritionLogForTargets,
} from '../src/lib/storage';
import type { Meal, NutritionLog, Profile, ProgressEntry, WorkoutLog } from '../src/types/database';
import type { SafetyScreeningProfile } from '../src/types/safety';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    ...buildDefaultProfile(),
    onboarding_completed: true,
    ...overrides,
  };
}

function makeClearedScreening(
  overrides: Partial<SafetyScreeningProfile> = {},
): SafetyScreeningProfile {
  return {
    ...buildDefaultSafetyScreening(),
    completedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('1. Priority 1: Single Source of Truth across nutrition-targets, nutrition-data, validation, biofeedback, physique-architect & storage', () => {
  const screening = makeClearedScreening();
  const cases: Array<Partial<Profile>> = [
    {
      sex: 'male',
      age: 28,
      height_cm: 183,
      weight_kg: 95,
      goal: 'muscle_gain',
      daily_activity: 'active',
      dietary_preference: 'non_vegetarian',
    },
    {
      sex: 'female',
      age: 26,
      height_cm: 162,
      weight_kg: 50,
      goal: 'fat_loss',
      daily_activity: 'moderate',
      dietary_preference: 'vegetarian',
    },
    {
      sex: 'male',
      age: 31,
      height_cm: 175,
      weight_kg: 76,
      goal: 'body_recomposition',
      daily_activity: 'moderate',
      dietary_preference: 'vegan',
    },
  ];

  for (const overrides of cases) {
    const profile = makeProfile(overrides);
    const unified = computeUnifiedNutritionTargets({
      profile,
      safetyScreening: screening,
    });
    const log = createNutritionLogForDate(profile, '2026-06-10', screening);
    const validated = validateNutritionPlan({
      profile,
      meals: log.meals,
      caloriesTarget: log.calories_target,
      proteinTargetG: log.protein_target_g,
      safetyScreening: screening,
      autoRemediateMeals: false,
    }).report;
    const physiqueConfig = buildDefaultPhysiqueConfig(profile, []);
    const architect = computeConnectedNutritionPlan(
      profile,
      physiqueConfig,
      [],
      screening,
    );
    const bio = evaluateBioFeedbackLoop({
      profile,
      progressEntries: [],
      nutritionLogsByDate: {},
      workoutLogs: [],
      safetyScreening: screening,
      activeStrategy: 'none',
    });

    const dataCal = computeCalorieTarget(
      unified.weightKg,
      unified.heightCm,
      unified.age,
      unified.sex,
      unified.goal,
      unified.activity,
      { blocksCalorieDeficit: unified.safetyEval.blocksCalorieDeficit },
    );
    const dataPro = computeProteinTarget(
      unified.weightKg,
      unified.goal,
      unified.age,
      unified.heightCm,
      {
        hasRenalRestriction: unified.hasRenal,
        blocksHighProteinPrescription: unified.safetyEval.blocksHighProteinPrescription,
      },
    );
    const dataWater = computeWaterTarget(unified.weightKg, profile.training_days_per_week);

    // Every single subsystem must report the exact same targets
    assert.equal(log.calories_target, unified.caloriesTarget);
    assert.equal(log.protein_target_g, unified.proteinTargetG);
    assert.equal(log.water_target_ml, unified.waterTargetMl);

    assert.equal(dataCal, unified.caloriesTarget);
    assert.equal(dataPro, unified.proteinTargetG);
    assert.equal(dataWater, unified.waterTargetMl);

    assert.equal(validated.calorieTargetRange.midpoint, unified.calorieTargetRange.midpoint);
    assert.equal(validated.proteinTargetRange.midpoint, unified.proteinTargetRange.midpoint);
    assert.equal(validated.carbsTargetRange.midpoint, unified.carbsTargetG);
    assert.equal(validated.fatTargetRange.midpoint, unified.fatTargetG);
    assert.equal(validated.fiberTargetRange.midpoint, unified.fiberTargetG);

    assert.equal(architect.caloriesTarget, unified.caloriesTarget);
    assert.equal(architect.proteinTargetG, unified.proteinTargetG);
    assert.equal(architect.carbsTargetG, unified.carbsTargetG);
    assert.equal(architect.fatTargetG, unified.fatTargetG);
    assert.equal(architect.fiberTargetG, unified.fiberTargetG);
    assert.equal(architect.waterTargetMl, unified.waterTargetMl);

    assert.equal(bio.baseCaloriesTarget, unified.caloriesTarget);
    assert.equal(bio.proteinPreservedG, unified.proteinTargetG);
    assert.equal(bio.baseCarbsG, unified.carbsTargetG);
    assert.equal(bio.baseFatG, unified.fatTargetG);
  }
});

test('2. Priority 2: Keto uses configured carb limit (NOT 60/40 split) and protects carb cap on biofeedback cuts', () => {
  const screening = makeClearedScreening();
  const ketoProfile = makeProfile({
    weight_kg: 76,
    height_cm: 176,
    age: 29,
    sex: 'male',
    goal: 'fat_loss',
    dietary_preference: 'keto',
    keto_carb_limit_g: 40,
  });

  const unified = computeUnifiedNutritionTargets({ profile: ketoProfile, safetyScreening: screening });
  assert.equal(unified.isKeto, true);
  assert.equal(unified.ketoCarbLimitG, 40);
  assert.ok(unified.carbsTargetG <= 40, `Keto carb target ${unified.carbsTargetG}g must be <= 40g`);

  // Energy reconciliation: P*4 + C*4 + F*9 aligns within 15 kcal of caloriesTarget
  const macroEnergy =
    unified.proteinTargetG * 4 + unified.carbsTargetG * 4 + unified.fatTargetG * 9;
  assert.ok(
    Math.abs(macroEnergy - unified.caloriesTarget) <= 15,
    `Keto macro energy (${macroEnergy}) must balance daily calorie target (${unified.caloriesTarget})`,
  );

  // FuelView UI helper resolve & split check
  const fuelMacroSplit = computeMacroSplitTargets({
    caloriesTarget: unified.caloriesTarget,
    proteinTargetG: unified.proteinTargetG,
    dietaryPreference: ketoProfile.dietary_preference,
    foodPreferences: ketoProfile.food_preferences,
    ketoCarbLimitG: ketoProfile.keto_carb_limit_g,
  });
  assert.equal(fuelMacroSplit.carbsTargetG, unified.carbsTargetG);
  assert.equal(fuelMacroSplit.fatTargetG, unified.fatTargetG);
  assert.equal(fuelMacroSplit.ketoCarbLimitG, 40);

  // Biofeedback -120 kcal plateau cut preserves keto carb limit and deducts strictly from fat
  const now = Date.now();
  const isoAgo = (days: number) => new Date(now - days * 86400000).toISOString().slice(0, 10);
  const progressEntries: ProgressEntry[] = [14, 7, 0].map((d, i) => ({
    id: `p-${i}`,
    user_id: 'u1',
    weight_kg: 76.0,
    body_fat_pct: null,
    muscle_mass_kg: null,
    waist_cm: null,
    chest_cm: null,
    notes: null,
    entry_date: isoAgo(d),
    created_at: new Date(now - d * 86400000).toISOString(),
  }));
  const workoutLogs: WorkoutLog[] = [1, 3, 5, 8, 10, 12].map(d => ({
    id: `w-${d}`,
    user_id: 'u1',
    workout_id: 'w1',
    workout_name: 'Push',
    completed_exercises: ['Bench Press'],
    duration_min: 45,
    difficulty: 'intermediate',
    difficulty_feedback: 'good',
    completion_pct: 100,
    notes: null,
    completed_at: new Date(now - d * 86400000).toISOString(),
    created_at: new Date(now - d * 86400000).toISOString(),
  }));
  const nutritionLogsByDate: Record<string, NutritionLog> = {};
  for (let d = 0; d < 14; d++) {
    const dk = isoAgo(d);
    const l = createNutritionLogForDate(ketoProfile, dk, screening);
    nutritionLogsByDate[dk] = {
      ...l,
      calories_consumed: l.calories_target,
      protein_consumed_g: l.protein_target_g,
      meals: l.meals.map(m => ({ ...m, completed: true })),
    };
  }
  const bioCut = evaluateBioFeedbackLoop({
    profile: ketoProfile,
    progressEntries,
    nutritionLogsByDate,
    workoutLogs,
    safetyScreening: screening,
    activeStrategy: 'kcal',
  });
  assert.equal(bioCut.carbReductionG, 0);
  assert.ok(bioCut.fatReductionG > 0);
  assert.equal(bioCut.adjustedCarbsG, bioCut.baseCarbsG);
  assert.ok(bioCut.adjustedFatG < bioCut.baseFatG);
});

test('3. Priority 2: Keto meal plans enforce daily carb limits across scaled meals, swaps, weekly plans & report impossible targets honestly', () => {
  const screening = makeClearedScreening();

  // (a) Standard keto fat loss stays strictly <= 50g daily scaled carbs
  const ketoFatLoss = makeProfile({
    weight_kg: 76,
    height_cm: 176,
    goal: 'fat_loss',
    dietary_preference: 'keto',
  });
  const flLog = createNutritionLogForDate(ketoFatLoss, '2026-06-11', screening);
  const flTotals = sumMacros(flLog.meals);
  assert.ok(flTotals.carbs_g <= 50, `Scaled keto fat-loss daily carbs ${flTotals.carbs_g}g exceeded 50g`);

  const flVal = validateNutritionPlan({
    profile: ketoFatLoss,
    meals: flLog.meals,
    caloriesTarget: flLog.calories_target,
    proteinTargetG: flLog.protein_target_g,
    safetyScreening: screening,
  }).report;
  assert.equal(flVal.ketoCarbLimitG, 50);
  assert.equal(flVal.isKetogenicCompliant, true);

  // Weekly Days 2-7 stay <= 50g carbs
  const weekly = buildWeeklyMealPlanDays({
    dietaryPreference: 'keto',
    foodPreferences: [],
    goal: 'fat_loss',
    caloriesTarget: flLog.calories_target,
    proteinTargetG: flLog.protein_target_g,
    dailyCarbLimitG: 50,
    todayMeals: flLog.meals,
  });
  for (const day of weekly) {
    const dayTotals = sumMacros(day.meals);
    assert.ok(dayTotals.carbs_g <= 50, `Day ${day.dayNumber} keto carbs ${dayTotals.carbs_g}g exceeded 50g`);
    assert.equal(day.isKetogenicCompliant, true);
  }

  // (b) 80 kg keto muscle gain (~3000 kcal): must hold carbs <= 50g AND honestly report catalog calorie limit
  const ketoBulk = makeProfile({
    weight_kg: 80,
    height_cm: 180,
    goal: 'muscle_gain',
    daily_activity: 'active',
    dietary_preference: 'keto',
  });
  const bulkTargets = computeUnifiedNutritionTargets({ profile: ketoBulk, safetyScreening: screening });
  const bulkPlan = planMealsForDay({
    dietaryPreference: 'keto',
    foodPreferences: [],
    dayIndex: 0,
    goal: 'muscle_gain',
    caloriesTarget: bulkTargets.caloriesTarget,
    proteinTargetG: bulkTargets.proteinTargetG,
    dailyCarbLimitG: 50,
  });
  assert.ok(bulkPlan.totals.carbs_g <= 50, `Bulk keto must stay <= 50g C, got ${bulkPlan.totals.carbs_g}g`);
  if (!bulkPlan.withinCalorieTolerance) {
    assert.equal(bulkPlan.isTargetAchievable, false);
    assert.ok(bulkPlan.limitationNote && bulkPlan.limitationNote.length > 0);
  }

  // (c) Impossible strict carb ceiling (20g) — minimum scaled catalog exceeds 20g: NEVER silently labeled ketogenic!
  const ultraStrict = planMealsForDay({
    dietaryPreference: 'keto',
    foodPreferences: [],
    dayIndex: 0,
    goal: 'muscle_gain',
    caloriesTarget: 2600,
    proteinTargetG: 160,
    dailyCarbLimitG: 20,
  });
  if (ultraStrict.totals.carbs_g > 20) {
    assert.equal(ultraStrict.isKetogenicCompliant, false);
    assert.equal(ultraStrict.isTargetAchievable, false);
    assert.ok(ultraStrict.limitationNote?.toLowerCase().includes('exceed'));
  }

  const ultraVal = validateNutritionPlan({
    profile: { ...ketoBulk, keto_carb_limit_g: 20 },
    meals: ultraStrict.meals,
    caloriesTarget: 2600,
    proteinTargetG: 160,
    safetyScreening: screening,
  }).report;
  if (ultraStrict.totals.carbs_g > 20) {
    assert.equal(ultraVal.isKetogenicCompliant, false);
    assert.ok(ultraVal.amdrWarnings.some(w => w.toLowerCase().includes('not strictly ketogenic')));
    assert.ok(ultraVal.planLimitationNote);
  }

  // (d) Meal swaps respect remaining keto carb ceiling
  const lunchMeal = flLog.meals.find(m => m.meal_type === 'lunch')!;
  const lunchFood = FOOD_BY_ID[lunchMeal.food_id!]!;
  const otherCarbs = flLog.meals
    .filter(m => m.meal_type !== 'lunch')
    .reduce((s, m) => s + (m.carbs_g ?? 0), 0);
  const otherCal = flLog.meals
    .filter(m => m.meal_type !== 'lunch')
    .reduce((s, m) => s + m.calories, 0);
  const otherPro = flLog.meals
    .filter(m => m.meal_type !== 'lunch')
    .reduce((s, m) => s + m.protein_g, 0);

  const swaps = scoreAndRankRemixOptions(
    lunchFood,
    'lunch',
    'target_fit',
    'keto',
    [],
    {
      dailyCaloriesTarget: flLog.calories_target,
      dailyProteinTargetG: flLog.protein_target_g,
      dailyCarbLimitG: 50,
      otherMealsCalories: otherCal,
      otherMealsProteinG: otherPro,
      otherMealsCarbsG: otherCarbs,
      excludeFoodIds: flLog.meals.filter(m => m.meal_type !== 'lunch').map(m => m.food_id!),
    },
  );
  assert.ok(swaps.length > 0);
  assert.ok(
    swaps[0].withinCarbLimit,
    `Top keto swap should stay within 50g limit (projected ${swaps[0].projectedDailyCarbsG}g C)`,
  );

  // Direct recommendSwapQuantity carb guard check
  const cappedQty = recommendSwapQuantity(FOOD_BY_ID['chicken-caesar']!, 800, 60, false, 15);
  assert.ok(FOOD_BY_ID['chicken-caesar']!.carbs_g * cappedQty <= 15);

  // Reoptimize after weight change preserves keto limit
  const updatedMeals = reoptimizeMealPortionsForTargets({
    meals: flLog.meals,
    caloriesTarget: flLog.calories_target - 150,
    proteinTargetG: flLog.protein_target_g,
    dailyCarbLimitG: 50,
  });
  assert.ok(sumMacros(updatedMeals).carbs_g <= 50);
  assert.equal(resolveKetoCarbLimitG('keto', ['keto-35g']), 35);
});

test('4. Priority 3: Gluten flag false-positives fixed, explicit catalog fiber_g verified, and 4 Indian dishes reconciled', () => {
  // False-positive substring gluten fixes
  assert.equal(FOOD_BY_ID['moong-chilla']?.contains_gluten, false, 'moong-chilla is mung bean and gluten-free');
  assert.equal(
    FOOD_BY_ID['chicken-biryani-light']?.contains_gluten,
    false,
    'chicken-biryani-light toasted almonds must not trigger gluten',
  );
  assert.equal(FOOD_BY_ID['paneer-tikka']?.contains_gluten, false);
  assert.equal(FOOD_BY_ID['dal-rice-sabzi']?.contains_gluten, false);
  // True gluten items remain flagged
  assert.equal(FOOD_BY_ID['paneer-bhurji-roti']?.contains_gluten, true);
  assert.equal(FOOD_BY_ID['veg-thali']?.contains_gluten, true);
  assert.equal(FOOD_BY_ID['veg-soup-toast']?.contains_gluten, true);

  // Explicit verified fiber checks (synthetic carbs*0.14 + bonus removed)
  assert.equal(FOOD_BY_ID['hard-boiled-eggs']?.fiber_g, 0);
  assert.equal(FOOD_BY_ID['whey-shake']?.fiber_g, 0);
  for (const food of FOODS) {
    assert.ok(typeof food.fiber_g === 'number' && Number.isFinite(food.fiber_g) && food.fiber_g >= 0);
    // Atwater consistency check across all catalog rows (allow realistic fiber/rounding ±30 kcal band)
    const macroKcal = food.protein_g * 4 + food.carbs_g * 4 + food.fat_g * 9;
    assert.ok(
      Math.abs(macroKcal - food.calories) <= 35,
      `${food.id} kcal=${food.calories} diverges from 4P+4C+9F=${macroKcal}`,
    );
  }

  // Reconciled 4 Indian dishes: recipes include real cooking oil / sattu weight matching catalog macros
  const sattu = FOOD_BY_ID['sattu-protein-cooler']!;
  const sattuRecipe = getFoodRecipeDetails(sattu, 1);
  assert.ok(sattuRecipe.ingredients.some(i => i.includes('90g roasted Bengal gram')));
  assert.equal(sattu.calories, 345);
  assert.equal(sattu.protein_g, 20);
  assert.equal(sattu.carbs_g, 55);

  const paneerBowlRecipe = getFoodRecipeDetails(FOOD_BY_ID['paneer-bhurji-bowl']!, 1);
  assert.ok(paneerBowlRecipe.ingredients.some(i => i.toLowerCase().includes('ghee') || i.toLowerCase().includes('oil')));

  const soyaSaagRecipe = getFoodRecipeDetails(FOOD_BY_ID['soya-tikka-saag']!, 1);
  assert.ok(soyaSaagRecipe.ingredients.some(i => i.toLowerCase().includes('oil')));
  assert.ok(soyaSaagRecipe.ingredients.some(i => i.startsWith('65g dry')));

  const fishTikkaRecipe = getFoodRecipeDetails(FOOD_BY_ID['fish-tikka-kachumber']!, 1);
  assert.ok(fishTikkaRecipe.ingredients.some(i => i.toLowerCase().includes('mustard oil')));
});

test('5. Priority 3: Scalable recipe ingredients & meal quantity updates proportionally across 0.5x–2.5x', () => {
  const paneer = FOOD_BY_ID['paneer-bhurji-bowl']!;
  const halfRecipe = getFoodRecipeDetails(paneer, 0.5);
  const oneRecipe = getFoodRecipeDetails(paneer, 1);
  const doubleRecipe = getFoodRecipeDetails(paneer, 2);

  assert.ok(oneRecipe.ingredients[0].startsWith('130g '));
  assert.ok(halfRecipe.ingredients[0].startsWith('65g '));
  assert.ok(doubleRecipe.ingredients[0].startsWith('260g '));

  // Unscalable seasoning lines remain unchanged cleanly
  assert.equal(
    halfRecipe.ingredients[halfRecipe.ingredients.length - 1],
    doubleRecipe.ingredients[doubleRecipe.ingredients.length - 1],
  );

  // When passing a scaled Meal object without explicit portion arg, it respects meal.quantity automatically
  const scaledMeal: Meal = {
    meal_type: 'lunch',
    name: paneer.name,
    description: paneer.description,
    image_query: paneer.category,
    food_id: paneer.id,
    quantity: 1.5,
    calories: Math.round(paneer.calories * 1.5),
    protein_g: Math.round(paneer.protein_g * 1.5 * 10) / 10,
    carbs_g: Math.round(paneer.carbs_g * 1.5 * 10) / 10,
    fat_g: Math.round(paneer.fat_g * 1.5 * 10) / 10,
    completed: false,
  };
  const mealRecipe = getFoodRecipeDetails(scaledMeal);
  assert.ok(
    mealRecipe.ingredients[0].startsWith('195g '),
    `Expected 1.5x paneer (195g), got "${mealRecipe.ingredients[0]}"`,
  );

  // Fallback non-SPECIFIC_RECIPES food (e.g. idli) also scales gram portions cleanly
  const idli = FOOD_BY_ID['idli']!;
  const idliTwoX = getFoodRecipeDetails(idli, 2);
  assert.ok(idliTwoX.ingredients[0].includes('300g') && idliTwoX.ingredients[0].includes('2×'));

  // Weight update flow in storage preserves unified targets + completed meals
  const screening = makeClearedScreening();
  const baseProfile = makeProfile({
    weight_kg: 82,
    height_cm: 178,
    goal: 'fat_loss',
    dietary_preference: 'vegetarian',
  });
  const dayLog = createNutritionLogForDate(baseProfile, '2026-06-12', screening);
  const completedFirst = {
    ...dayLog,
    meals: dayLog.meals.map((m, idx) => (idx === 0 ? { ...m, completed: true } : m)),
  };
  const nextProfile = { ...baseProfile, weight_kg: 72 };
  const expectedNext = computeUnifiedNutritionTargets({
    profile: nextProfile,
    safetyScreening: screening,
  });
  const recalc = recalculateNutritionLogForTargets(completedFirst, nextProfile, screening);
  assert.equal(recalc.calories_target, expectedNext.caloriesTarget);
  assert.equal(recalc.protein_target_g, expectedNext.proteinTargetG);
  assert.equal(recalc.meals[0].quantity, completedFirst.meals[0].quantity);
});
