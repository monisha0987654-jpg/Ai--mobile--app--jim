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

import { FOOD_BY_ID, type MealSlot } from '../src/lib/food-catalog';
import {
  buildWeeklyMealPlanDays,
  planMealsForDay,
} from '../src/lib/meal-planner';
import {
  scoreAndRankRemixOptions,
} from '../src/lib/meal-remix';
import {
  clampPortionScale,
  getMealNutritionSource,
  getMealsForDay,
  isEggFood,
  isFoodAllowed,
  isIndianFood,
  MAX_PORTION_SCALE,
  MIN_PORTION_SCALE,
  rescaleMeal,
  sumMacros,
} from '../src/lib/nutrition-data';
import { validateNutritionPlan } from '../src/lib/nutrition-validation';
import {
  buildDefaultSafetyScreening,
  evaluateSafetyScreening,
} from '../src/lib/safety-screening';
import { buildManualMeal } from '../src/lib/snap-track';
import {
  buildDefaultProfile,
  createNutritionLogForDate,
  recalculateNutritionLogForTargets,
} from '../src/lib/storage';
import type { Meal, Profile } from '../src/types/database';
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

function assertAllMealsWithinCatalogAndPortionBounds(meals: Meal[], label: string) {
  const seen = new Set<string>();
  for (const meal of meals) {
    assert.ok(meal.food_id, `${label}: expected verified food_id on ${meal.name}`);
    const food = FOOD_BY_ID[meal.food_id!];
    assert.ok(food, `${label}: food_id ${meal.food_id} missing from FOOD_BY_ID`);
    assert.equal(
      seen.has(meal.food_id!),
      false,
      `${label}: duplicate dish ${meal.food_id} on same day`,
    );
    seen.add(meal.food_id!);
    const qty = meal.quantity ?? 1;
    assert.ok(
      qty >= MIN_PORTION_SCALE && qty <= MAX_PORTION_SCALE,
      `${label}: quantity ${qty} for ${meal.name} out of [${MIN_PORTION_SCALE}, ${MAX_PORTION_SCALE}]`,
    );
    assert.equal(getMealNutritionSource(meal), 'verified_catalog');
  }
}

test('1. 50 kg Fat-Loss profile plans realistic portions within ±10% calories & protein', () => {
  const profile = makeProfile({
    sex: 'female',
    age: 26,
    height_cm: 162,
    weight_kg: 50,
    goal: 'fat_loss',
    daily_activity: 'moderate',
    dietary_preference: 'non_vegetarian',
    food_preferences: [],
  });
  const screening = makeClearedScreening();
  const log = createNutritionLogForDate(profile, '2026-06-01', screening);
  const totals = sumMacros(log.meals);

  assert.equal(log.meals.length, 4);
  assertAllMealsWithinCatalogAndPortionBounds(log.meals, '50kg-fat-loss');

  const calDev = Math.abs(totals.calories - log.calories_target) / log.calories_target;
  const proDev = Math.abs(totals.protein_g - log.protein_target_g) / log.protein_target_g;
  assert.ok(calDev <= 0.1, `Expected <=10% calorie deviation, got ${(calDev * 100).toFixed(1)}% (${totals.calories} vs ${log.calories_target})`);
  assert.ok(proDev <= 0.1, `Expected <=10% protein deviation, got ${(proDev * 100).toFixed(1)}% (${totals.protein_g} vs ${log.protein_target_g})`);
});

test('2. 95 kg Muscle-Building profile plans scaled portions within ±10% calories & protein', () => {
  const profile = makeProfile({
    sex: 'male',
    age: 28,
    height_cm: 183,
    weight_kg: 95,
    goal: 'muscle_gain',
    daily_activity: 'active',
    dietary_preference: 'non_vegetarian',
    food_preferences: [],
  });
  const screening = makeClearedScreening();
  const log = createNutritionLogForDate(profile, '2026-06-01', screening);
  const totals = sumMacros(log.meals);

  assert.equal(log.meals.length, 4);
  assertAllMealsWithinCatalogAndPortionBounds(log.meals, '95kg-muscle-gain');

  const calDev = Math.abs(totals.calories - log.calories_target) / log.calories_target;
  const proDev = Math.abs(totals.protein_g - log.protein_target_g) / log.protein_target_g;
  assert.ok(calDev <= 0.1, `Expected <=10% calorie deviation, got ${(calDev * 100).toFixed(1)}% (${totals.calories} vs ${log.calories_target})`);
  assert.ok(proDev <= 0.1, `Expected <=10% protein deviation, got ${(proDev * 100).toFixed(1)}% (${totals.protein_g} vs ${log.protein_target_g})`);
  assert.ok(
    log.meals.some(m => (m.quantity ?? 1) > 1),
    'Expected portion scaling > 1x for high-calorie muscle-building target',
  );
});

test('3. Fat Loss, Muscle Building, and Body Recomposition produce genuinely different nutrition plans', () => {
  const screening = makeClearedScreening();
  const base = {
    sex: 'male' as const,
    age: 29,
    height_cm: 176,
    weight_kg: 76,
    daily_activity: 'moderate' as const,
    dietary_preference: 'non_vegetarian' as const,
    food_preferences: [] as string[],
  };

  const fatLossLog = createNutritionLogForDate(
    makeProfile({ ...base, goal: 'fat_loss' }),
    '2026-06-02',
    screening,
  );
  const recompLog = createNutritionLogForDate(
    makeProfile({ ...base, goal: 'body_recomposition' }),
    '2026-06-02',
    screening,
  );
  const muscleLog = createNutritionLogForDate(
    makeProfile({ ...base, goal: 'muscle_gain' }),
    '2026-06-02',
    screening,
  );

  // Calorie ordering: Fat Loss < Body Recomposition < Muscle Building
  assert.ok(fatLossLog.calories_target < recompLog.calories_target);
  assert.ok(recompLog.calories_target < muscleLog.calories_target);

  const sig = (log: typeof fatLossLog) =>
    log.meals.map(m => `${m.food_id}:${m.quantity ?? 1}`).join('|');

  assert.notEqual(sig(fatLossLog), sig(recompLog), 'Fat loss and Recomp plans must differ');
  assert.notEqual(sig(recompLog), sig(muscleLog), 'Recomp and Muscle gain plans must differ');
  assert.notEqual(sig(fatLossLog), sig(muscleLog), 'Fat loss and Muscle gain plans must differ');

  // Planned totals align within ±10% on all 3 goals
  for (const [name, log] of [
    ['fat_loss', fatLossLog],
    ['body_recomposition', recompLog],
    ['muscle_gain', muscleLog],
  ] as const) {
    const t = sumMacros(log.meals);
    const calDev = Math.abs(t.calories - log.calories_target) / log.calories_target;
    const proDev = Math.abs(t.protein_g - log.protein_target_g) / log.protein_target_g;
    assert.ok(calDev <= 0.1, `${name} kcal deviation too high: ${(calDev * 100).toFixed(1)}%`);
    assert.ok(proDev <= 0.1, `${name} protein deviation too high: ${(proDev * 100).toFixed(1)}%`);
  }
});

test('4. Vegetarian & Vegan plans stay strict, exclude eggs/meat/dairy cleanly, and include Indian options', () => {
  const screening = makeClearedScreening();

  for (const diet of ['vegetarian', 'vegan'] as const) {
    for (const goal of ['fat_loss', 'body_recomposition', 'muscle_gain'] as const) {
      const profile = makeProfile({
        weight_kg: 68,
        height_cm: 172,
        goal,
        dietary_preference: diet,
      });
      const log = createNutritionLogForDate(profile, '2026-06-03', screening);
      assertAllMealsWithinCatalogAndPortionBounds(log.meals, `${diet}-${goal}`);
      for (const m of log.meals) {
        const f = FOOD_BY_ID[m.food_id!]!;
        assert.equal(isFoodAllowed(f, diet, []), true, `${f.id} violates ${diet}`);
        if (diet === 'vegetarian') {
          assert.equal(isEggFood(f), false, `Vegetarian plan must exclude egg dish ${f.id}`);
        }
        if (diet === 'vegan') {
          assert.equal(f.vegan, true, `Vegan plan must exclude non-vegan ${f.id}`);
          assert.equal(f.contains_dairy, false);
        }
      }
      const totals = sumMacros(log.meals);
      assert.ok(
        Math.abs(totals.calories - log.calories_target) / log.calories_target <= 0.1,
        `${diet}-${goal} kcal off target: ${totals.calories} vs ${log.calories_target}`,
      );
      assert.ok(
        Math.abs(totals.protein_g - log.protein_target_g) / log.protein_target_g <= 0.1,
        `${diet}-${goal} protein off target: ${totals.protein_g} vs ${log.protein_target_g}`,
      );
    }
  }
});

test('5. Keto profile keeps base carbohydrate bounds and honors daily energy/protein targets', () => {
  const screening = makeClearedScreening();
  const ketoProfile = makeProfile({
    weight_kg: 76,
    height_cm: 176,
    goal: 'fat_loss',
    dietary_preference: 'keto',
  });
  const log = createNutritionLogForDate(ketoProfile, '2026-06-04', screening);
  assertAllMealsWithinCatalogAndPortionBounds(log.meals, 'keto-fat-loss');
  for (const m of log.meals) {
    const f = FOOD_BY_ID[m.food_id!]!;
    assert.ok(f.carbs_g <= 15, `Keto food ${f.id} exceeds 15g base carbs (${f.carbs_g}g)`);
  }
  const totals = sumMacros(log.meals);
  assert.ok(Math.abs(totals.calories - log.calories_target) / log.calories_target <= 0.1);
  assert.ok(Math.abs(totals.protein_g - log.protein_target_g) / log.protein_target_g <= 0.1);
});

test('6. Renal restriction & P0 safety blocks are never overridden by meal planning or recalculation', () => {
  const profile = makeProfile({
    weight_kg: 78,
    height_cm: 175,
    goal: 'fat_loss',
    dietary_preference: 'vegetarian',
  });
  const renalScreening = makeClearedScreening({
    diagnosedChronicConditions: ['kidney_disease'],
    allergiesAndIntolerances: ['dairy-free'],
  });
  const evalResult = evaluateSafetyScreening(renalScreening, profile, []);
  assert.equal(evalResult.hasRenal, true);
  assert.equal(evalResult.blocksCalorieDeficit, true);
  assert.equal(evalResult.blocksHighProteinPrescription, true);

  const log = createNutritionLogForDate(profile, '2026-06-05', renalScreening);
  // Target protein <= 1.0 g/kg (<= 78g)
  assert.ok(log.protein_target_g <= 78, `Renal protein target ${log.protein_target_g}g exceeded 1.0 g/kg`);
  const totals = sumMacros(log.meals);
  assert.ok(
    totals.protein_g <= 86,
    `Planned protein ${totals.protein_g}g should respect renal low-protein ceiling`,
  );
  // All meals remain dairy-free vegetarian
  for (const m of log.meals) {
    const f = FOOD_BY_ID[m.food_id!]!;
    assert.equal(f.contains_dairy, false);
    assert.equal(f.vegetarian, true);
  }

  // Attempting to push high protein / lower kcal via recalculateNutritionLogForTargets stays blocked
  const forced = recalculateNutritionLogForTargets(log, profile, renalScreening, {
    caloriesTarget: 1300,
    proteinTargetG: 180,
  });
  assert.ok(forced.calories_target >= log.calories_target, 'Renal deficit block must remain active');
  assert.ok(forced.protein_target_g <= 78, 'Renal protein cap must remain active');
});

test('7. Multiple allergies stay strict; impossible targets honestly report limitations without inventing data', () => {
  const allergies = ['dairy-free', 'gluten-free', 'nut-free', 'soy-free', 'fish-free'];
  const multiAllergyPlan = planMealsForDay({
    dietaryPreference: 'vegetarian',
    foodPreferences: allergies,
    dayIndex: 0,
    goal: 'body_recomposition',
    caloriesTarget: 1950,
    proteinTargetG: 115,
  });

  for (const m of multiAllergyPlan.meals) {
    const f = FOOD_BY_ID[m.food_id!]!;
    assert.equal(f.contains_dairy, false);
    assert.equal(f.contains_gluten, false);
    assert.equal(f.contains_nuts, false);
    assert.equal(f.contains_soy, false);
    assert.equal(f.contains_fish, false);
    assert.equal(f.vegetarian, true);
    assert.equal(isEggFood(f), false);
  }

  // Extreme impossible scenario: Keto + dairy-free + egg-free + fish-free + nut-free + soy-free
  const impossible = planMealsForDay({
    dietaryPreference: 'keto',
    foodPreferences: [
      'dairy-free',
      'egg-free',
      'fish-free',
      'nut-free',
      'peanut-free',
      'soy-free',
    ],
    dayIndex: 0,
    goal: 'fat_loss',
    caloriesTarget: 2200,
    proteinTargetG: 160,
  });
  // Verify every returned meal (if any) still obeys every single filter, and impossibility is flagged
  for (const m of impossible.meals) {
    const f = FOOD_BY_ID[m.food_id!]!;
    assert.ok(f.carbs_g <= 15);
    assert.equal(f.contains_soy, false);
    assert.equal(f.contains_nuts, false);
    assert.equal(f.contains_dairy, false);
    assert.equal(f.contains_egg, false);
    assert.equal(f.contains_fish, false);
  }
  assert.equal(impossible.isTargetAchievable, false);
  assert.ok(
    typeof impossible.limitationNote === 'string' && impossible.limitationNote.length > 0,
    'Expected clear limitationNote when catalog bounds prevent hitting target under strict filters',
  );
});

test('8. Weight change & target updates recalculate meal portions while preserving completed meals', () => {
  const screening = makeClearedScreening();
  const initialProfile = makeProfile({
    weight_kg: 76,
    height_cm: 176,
    goal: 'fat_loss',
    dietary_preference: 'non_vegetarian',
  });
  const dayLog = createNutritionLogForDate(initialProfile, '2026-06-06', screening);
  // Complete breakfast (must stay frozen) and leave lunch/dinner/snack uncompleted
  const withBreakfastDone = {
    ...dayLog,
    meals: dayLog.meals.map((m, idx) => (idx === 0 ? { ...m, completed: true } : m)),
  };
  const originalBreakfast = withBreakfastDone.meals[0];

  // User weight drops to 65 kg & biofeedback applies -120 kcal adjustment
  const lighterProfile = { ...initialProfile, weight_kg: 65 };
  const recalculated = recalculateNutritionLogForTargets(
    withBreakfastDone,
    lighterProfile,
    screening,
  );

  assert.ok(
    recalculated.calories_target < dayLog.calories_target,
    'Lower body weight should lower daily calorie target',
  );
  assert.equal(
    recalculated.meals[0].food_id,
    originalBreakfast.food_id,
    'Completed meal must remain untouched',
  );
  assert.equal(
    recalculated.meals[0].quantity,
    originalBreakfast.quantity,
    'Completed meal portion must remain untouched',
  );

  const recalTotals = sumMacros(recalculated.meals);
  assert.ok(
    recalTotals.calories < sumMacros(withBreakfastDone.meals).calories,
    'Uncompleted meal portions must scale down when target decreases',
  );
  for (const m of recalculated.meals) {
    const qty = m.quantity ?? 1;
    assert.ok(qty >= MIN_PORTION_SCALE && qty <= MAX_PORTION_SCALE);
  }
});

test('9. Seven-day rotation avoids same-day duplicates and varies meals across days 1–7', () => {
  for (const [diet, goal] of [
    ['non_vegetarian', 'fat_loss'],
    ['vegetarian', 'muscle_gain'],
    ['non_vegetarian', 'body_recomposition'],
  ] as const) {
    const day1 = getMealsForDay({
      dietaryPreference: diet,
      foodPreferences: [],
      dayIndex: 10,
      goal,
      caloriesTarget: goal === 'fat_loss' ? 1850 : goal === 'muscle_gain' ? 2750 : 2250,
      proteinTargetG: goal === 'fat_loss' ? 140 : goal === 'muscle_gain' ? 165 : 145,
    });
    assertAllMealsWithinCatalogAndPortionBounds(day1, `day1-${diet}-${goal}`);

    const days2To7 = buildWeeklyMealPlanDays({
      dietaryPreference: diet,
      foodPreferences: [],
      goal,
      caloriesTarget: goal === 'fat_loss' ? 1850 : goal === 'muscle_gain' ? 2750 : 2250,
      proteinTargetG: goal === 'fat_loss' ? 140 : goal === 'muscle_gain' ? 165 : 145,
      baseDayIndex: 10,
      todayMeals: day1,
    });

    assert.equal(days2To7.length, 6);
    const allWeekFoodIds = new Set<string>(day1.map(m => m.food_id!));
    const slotDishSets: Record<MealSlot, Set<string>> = {
      breakfast: new Set([day1.find(m => m.meal_type === 'breakfast')?.food_id ?? '']),
      lunch: new Set([day1.find(m => m.meal_type === 'lunch')?.food_id ?? '']),
      dinner: new Set([day1.find(m => m.meal_type === 'dinner')?.food_id ?? '']),
      snack: new Set([day1.find(m => m.meal_type === 'snack')?.food_id ?? '']),
    };

    for (const d of days2To7) {
      assertAllMealsWithinCatalogAndPortionBounds(d.meals, `day${d.dayNumber}-${diet}-${goal}`);
      for (const m of d.meals) {
        allWeekFoodIds.add(m.food_id!);
        slotDishSets[m.meal_type as MealSlot]?.add(m.food_id!);
      }
    }

    assert.ok(
      allWeekFoodIds.size >= 12,
      `Expected >= 12 distinct dishes across 7 days for ${diet}-${goal}, got ${allWeekFoodIds.size}`,
    );
    assert.ok(
      slotDishSets.lunch.size >= 3 && slotDishSets.dinner.size >= 3,
      `Expected multi-dish rotation in lunch/dinner across the week (${diet}-${goal})`,
    );
  }
});

test('10. Portion scaling (0.5x–2.5x), target-aware meal swaps, Indian alternatives & Verified-vs-AI distinction', () => {
  // Clamp bounds 0.5x–2.5x
  assert.equal(clampPortionScale(0.1), 0.5);
  assert.equal(clampPortionScale(2.5), 2.5);
  assert.equal(clampPortionScale(4.0), 2.5);

  const paneer = FOOD_BY_ID['paneer-bhurji-bowl']!;
  assert.ok(paneer, 'Expected paneer-bhurji-bowl in verified catalog');
  const scaledMeal = rescaleMeal(
    {
      meal_type: 'lunch',
      name: paneer.name,
      description: paneer.description,
      image_query: paneer.category,
      food_id: paneer.id,
      quantity: 1,
      calories: paneer.calories,
      protein_g: paneer.protein_g,
      carbs_g: paneer.carbs_g,
      fat_g: paneer.fat_g,
      completed: false,
    },
    2.5,
  );
  assert.equal(scaledMeal.quantity, 2.5);
  assert.equal(scaledMeal.calories, Math.round(paneer.calories * 2.5));

  // Target-aware swap + Indian veg vs non-veg alternatives
  const fishLunch = FOOD_BY_ID['fish-tikka-kachumber']!;
  assert.ok(fishLunch, 'Expected fish-tikka-kachumber in catalog');

  const indianAltsForNonVeg = scoreAndRankRemixOptions(
    fishLunch,
    'lunch',
    'indian_alt',
    'non_vegetarian',
    ['nut-free'],
    {
      dailyCaloriesTarget: 2100,
      dailyProteinTargetG: 145,
      otherMealsCalories: 1450,
      otherMealsProteinG: 100,
      excludeFoodIds: ['oatmeal'],
      userGoal: 'body_recomposition',
    },
  );
  assert.ok(indianAltsForNonVeg.length >= 2);
  for (const opt of indianAltsForNonVeg) {
    assert.equal(opt.food.contains_nuts, false, 'Swap must honor nut-free restriction');
    assert.ok(isIndianFood(opt.food), `Expected Indian alt, got ${opt.food.id}`);
    assert.ok(opt.recommendedQuantity >= 0.5 && opt.recommendedQuantity <= 2.5);
  }
  assert.ok(
    indianAltsForNonVeg.some(o => o.food.vegetarian) &&
      indianAltsForNonVeg.some(o => !o.food.vegetarian),
    'Indian alternatives should surface both vegetarian and non-vegetarian options for non-veg profile',
  );

  // Best target_fit option lands close to remaining calorie & protein budget (650 kcal, 45g protein)
  const targetFitSwaps = scoreAndRankRemixOptions(
    fishLunch,
    'lunch',
    'target_fit',
    'non_vegetarian',
    [],
    {
      dailyCaloriesTarget: 2100,
      dailyProteinTargetG: 145,
      otherMealsCalories: 1450,
      otherMealsProteinG: 100,
      userGoal: 'body_recomposition',
    },
  );
  assert.ok(targetFitSwaps[0]?.fitsDailyTargets, 'Top target_fit swap should fit ±10% daily target');

  // Verified catalog vs AI Photo Estimate vs Manual Entry distinction
  assert.equal(getMealNutritionSource(scaledMeal), 'verified_catalog');
  const aiMeal: Meal = {
    meal_type: 'dinner',
    name: 'AI Plate Photo',
    description: 'Logged via Smart Plate AI · Macro estimate',
    image_query: 'dinner',
    calories: 540,
    protein_g: 32,
    carbs_g: 55,
    fat_g: 18,
    completed: true,
    nutrition_source: 'ai_photo_estimate',
  };
  assert.equal(getMealNutritionSource(aiMeal), 'ai_photo_estimate');

  const manualRes = buildManualMeal(
    { name: 'Home Dal Rice', calories: '420', protein: '14', carbs: '68', fat: '9', servings: '1', ingredients: '' },
    'lunch',
  );
  assert.ok('meal' in manualRes);
  assert.equal(getMealNutritionSource(manualRes.meal), 'manual_entry');

  const val = validateNutritionPlan({
    profile: makeProfile(),
    meals: [scaledMeal, aiMeal, manualRes.meal],
    safetyScreening: makeClearedScreening(),
    autoRemediateMeals: false,
  });
  assert.ok(
    val.report.guidanceNotes.some(n => n.toLowerCase().includes('unverified') || n.toLowerCase().includes('ai photo')),
    'Expected validation guidance distinguishing AI photo/manual estimates from verified catalog entries',
  );
});
