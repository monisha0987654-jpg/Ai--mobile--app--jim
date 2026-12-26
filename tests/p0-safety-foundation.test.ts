import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal in-memory localStorage mock before storage helpers run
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
  foodsForSlot,
  getMealsForDay,
  isFoodAllowed,
} from '../src/lib/nutrition-data';
import {
  computeEerAndCalorieTargetRange,
  validateNutritionPlan,
} from '../src/lib/nutrition-validation';
import {
  buildDefaultSafetyScreening,
  evaluateSafetyScreening,
  LACTATION_CONDITION_SENTINEL,
  normalizeSafetyScreening,
} from '../src/lib/safety-screening';
import { evaluateBioFeedbackLoop } from '../src/lib/biofeedback-engine';
import {
  buildDefaultProfile,
  createNutritionLogForDate,
  enforceNutritionLogSafety,
  getLocalDateKey,
  loadAppState,
  saveAppState,
} from '../src/lib/storage';
import { runSafetyValidationSuite } from '../src/lib/validation-test-suite';
import type { Profile, ProgressEntry, WorkoutLog } from '../src/types/database';
import type { SafetyScreeningProfile } from '../src/types/safety';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    ...buildDefaultProfile(),
    onboarding_completed: true,
    ...overrides,
  };
}

function makeClearedScreening(overrides: Partial<SafetyScreeningProfile> = {}): SafetyScreeningProfile {
  return {
    ...buildDefaultSafetyScreening(),
    completedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('1. Existing safety validation suite passes 100%', () => {
  const suite = runSafetyValidationSuite();
  for (const c of suite.cases) {
    assert.equal(c.passed, true, `Suite case ${c.id} failed: ${c.failures.join('; ')}`);
  }
  assert.equal(suite.allPassed, true);
});

test('2. Baseline unscreened users hold maintenance calories and conservative protein until screening completes', () => {
  const profile = makeProfile({
    goal: 'fat_loss',
    weight_kg: 80,
    height_cm: 178,
    age: 29,
    sex: 'male',
    daily_activity: 'moderate',
  });
  const unscreened = buildDefaultSafetyScreening();
  assert.equal(unscreened.completedAt, null);

  const evalUnscreened = evaluateSafetyScreening(unscreened, profile, []);
  assert.equal(evalUnscreened.screeningCompleted, false);
  assert.equal(evalUnscreened.blocksCalorieDeficit, true);
  assert.equal(evalUnscreened.blocksHighProteinPrescription, true);
  // Workouts must not be blocked solely because screening is pending
  assert.equal(evalUnscreened.requiresMedicalClearance, false);

  const today = getLocalDateKey();
  const unscreenedLog = createNutritionLogForDate(profile, today, unscreened);
  const eer = computeEerAndCalorieTargetRange({
    weightKg: 80,
    heightCm: 178,
    age: 29,
    sex: 'male',
    goal: 'fat_loss',
    activity: 'moderate',
    blocksCalorieDeficit: false,
  });

  // Held at maintenance (>= EER midpoint) and baseline protein <= 1.1 g/kg (88g)
  assert.ok(
    unscreenedLog.calories_target >= eer.eerRange.midpoint,
    `Expected unscreened kcal (${unscreenedLog.calories_target}) >= EER (${eer.eerRange.midpoint})`,
  );
  assert.ok(
    unscreenedLog.protein_target_g <= Math.round(80 * 1.1),
    `Expected conservative protein <= 88g, got ${unscreenedLog.protein_target_g}`,
  );

  // Unlocking after screening completes
  const screened = makeClearedScreening();
  const screenedLog = createNutritionLogForDate(profile, today, screened);
  assert.ok(screenedLog.calories_target < eer.eerRange.midpoint);
  assert.ok(screenedLog.protein_target_g > Math.round(80 * 1.1));
});

test('3. Under-18, pregnancy, breastfeeding, ED history, renal disease & BMI < 18.5 block automatic deficits', () => {
  const today = getLocalDateKey();

  // (a) Under-18
  const minor = makeProfile({ age: 16, goal: 'fat_loss', weight_kg: 62, height_cm: 168 });
  const cleared = makeClearedScreening();
  const minorEval = evaluateSafetyScreening(cleared, minor, []);
  assert.equal(minorEval.blocksCalorieDeficit, true);
  const minorLog = createNutritionLogForDate(minor, today, cleared);
  const minorReport = validateNutritionPlan({
    profile: minor,
    meals: minorLog.meals,
    caloriesTarget: minorLog.calories_target,
    proteinTargetG: minorLog.protein_target_g,
    safetyScreening: cleared,
  }).report;
  assert.ok(minorLog.calories_target >= minorReport.eerRange.midpoint);

  // (b) Pregnancy
  const adultFemale = makeProfile({ sex: 'female', age: 29, weight_kg: 64, height_cm: 165, goal: 'fat_loss' });
  const pregScreening = makeClearedScreening({ pregnantOrPostpartum: true });
  const pregLog = createNutritionLogForDate(adultFemale, today, pregScreening);
  const pregReport = validateNutritionPlan({
    profile: adultFemale,
    meals: pregLog.meals,
    safetyScreening: pregScreening,
  }).report;
  assert.ok(pregLog.calories_target >= pregReport.eerRange.midpoint);

  // (c) Breastfeeding + sentinel round-trip
  const lactationScreening = makeClearedScreening({ breastfeeding: true });
  const lactationEval = evaluateSafetyScreening(lactationScreening, adultFemale, []);
  assert.equal(lactationEval.blocksCalorieDeficit, true);
  const encodedViaSentinel = normalizeSafetyScreening({
    ...lactationScreening,
    breastfeeding: false,
    diagnosedChronicConditions: ['none', LACTATION_CONDITION_SENTINEL as never],
  });
  assert.equal(encodedViaSentinel.breastfeeding, true);
  assert.equal(
    encodedViaSentinel.diagnosedChronicConditions.includes(LACTATION_CONDITION_SENTINEL as never),
    false,
  );
  const lactationLog = createNutritionLogForDate(adultFemale, today, lactationScreening);
  assert.ok(lactationLog.calories_target >= pregReport.eerRange.midpoint);

  // (d) Eating-disorder history
  const edScreening = makeClearedScreening({ disorderedEatingHistory: true });
  const edLog = createNutritionLogForDate(adultFemale, today, edScreening);
  assert.ok(edLog.calories_target >= pregReport.eerRange.midpoint);

  // (e) Renal disease: blocks deficit + caps protein <= 1.0 g/kg
  const renalMale = makeProfile({ weight_kg: 80, height_cm: 175, age: 40, goal: 'muscle_gain' });
  const renalScreening = makeClearedScreening({ diagnosedChronicConditions: ['kidney_disease'] });
  const renalEval = evaluateSafetyScreening(renalScreening, renalMale, []);
  assert.equal(renalEval.blocksCalorieDeficit, true);
  assert.equal(renalEval.blocksHighProteinPrescription, true);
  const renalLog = createNutritionLogForDate(renalMale, today, renalScreening);
  assert.ok(renalLog.protein_target_g <= 80, `Renal protein exceeded 1.0 g/kg: ${renalLog.protein_target_g}`);
  const enforcedArchitectSync = enforceNutritionLogSafety(
    { ...renalLog, calories_target: 1500, protein_target_g: 185 },
    renalMale,
    renalScreening,
  );
  assert.ok(enforcedArchitectSync.protein_target_g <= 80);
  assert.ok(enforcedArchitectSync.calories_target >= renalLog.calories_target);

  // (f) BMI < 18.5
  const underweightProfile = makeProfile({
    sex: 'female',
    age: 25,
    height_cm: 170,
    weight_kg: 50, // BMI ~ 17.3
    goal: 'body_recomposition',
  });
  const uwEval = evaluateSafetyScreening(cleared, underweightProfile, []);
  assert.equal(uwEval.underweightBmi, true);
  assert.equal(uwEval.blocksCalorieDeficit, true);
  const uwLog = createNutritionLogForDate(underweightProfile, today, cleared);
  const uwReport = validateNutritionPlan({
    profile: underweightProfile,
    meals: uwLog.meals,
    safetyScreening: cleared,
  }).report;
  assert.ok(uwLog.calories_target >= uwReport.eerRange.midpoint);
});

test('4. Bio-feedback loop never prescribes -120 kcal plateau cuts for blocked populations', () => {
  const baseDate = Date.now();
  const daysAgoIso = (days: number) => new Date(baseDate - days * 86400000).toISOString().slice(0, 10);

  const underweight = makeProfile({
    sex: 'female',
    age: 26,
    height_cm: 170,
    weight_kg: 51, // BMI 17.6
    goal: 'fat_loss',
  });
  const progressEntries: ProgressEntry[] = [
    {
      id: 'p1',
      user_id: 'u1',
      weight_kg: 51.0,
      body_fat_pct: null,
      muscle_mass_kg: null,
      waist_cm: null,
      chest_cm: null,
      notes: null,
      entry_date: daysAgoIso(14),
      created_at: new Date(baseDate - 14 * 86400000).toISOString(),
    },
    {
      id: 'p2',
      user_id: 'u1',
      weight_kg: 51.0,
      body_fat_pct: null,
      muscle_mass_kg: null,
      waist_cm: null,
      chest_cm: null,
      notes: null,
      entry_date: daysAgoIso(7),
      created_at: new Date(baseDate - 7 * 86400000).toISOString(),
    },
    {
      id: 'p3',
      user_id: 'u1',
      weight_kg: 51.0,
      body_fat_pct: null,
      muscle_mass_kg: null,
      waist_cm: null,
      chest_cm: null,
      notes: null,
      entry_date: daysAgoIso(0),
      created_at: new Date(baseDate).toISOString(),
    },
  ];
  const workoutLogs: WorkoutLog[] = [1, 3, 5, 8, 10, 12].map(d => ({
    id: `w-${d}`,
    user_id: 'u1',
    workout_id: 'w1',
    workout_name: 'Strength',
    completed_exercises: ['Squat'],
    duration_min: 35,
    difficulty: 'intermediate',
    difficulty_feedback: 'good',
    completion_pct: 100,
    notes: null,
    completed_at: new Date(baseDate - d * 86400000).toISOString(),
    created_at: new Date(baseDate - d * 86400000).toISOString(),
  }));
  const nutritionLogsByDate: Record<string, ReturnType<typeof createNutritionLogForDate>> = {};
  for (let d = 0; d < 14; d++) {
    const dk = daysAgoIso(d);
    const log = createNutritionLogForDate(underweight, dk, makeClearedScreening());
    nutritionLogsByDate[dk] = {
      ...log,
      calories_consumed: log.calories_target,
      protein_consumed_g: log.protein_target_g,
      meals: log.meals.map(m => ({ ...m, completed: true })),
    };
  }

  const bio = evaluateBioFeedbackLoop({
    profile: underweight,
    progressEntries,
    nutritionLogsByDate,
    workoutLogs,
    safetyScreening: makeClearedScreening(),
    activeStrategy: 'kcal',
  });

  assert.equal(bio.canReduceCalories, false);
  assert.equal(bio.stallDetected, false);
  assert.equal(bio.activeStrategy, 'none');
  assert.ok(bio.adjustedCaloriesTarget >= bio.baseCaloriesTarget);
});

test('5. Allergen metadata fixes, vegetarian egg exclusion & zero unsafe fallbacks', () => {
  // Known defective catalog items fixed
  assert.equal(FOOD_BY_ID['overnight-oats']?.contains_dairy, true);
  assert.equal(FOOD_BY_ID['overnight-oats']?.contains_gluten, true);
  assert.equal(FOOD_BY_ID['overnight-oats']?.contains_nuts, true);
  assert.equal(FOOD_BY_ID['turkey-wrap']?.contains_dairy, true);
  assert.equal(FOOD_BY_ID['turkey-wrap']?.contains_gluten, true);
  assert.equal(FOOD_BY_ID['chicken-biryani-light']?.contains_dairy, true);
  assert.equal(FOOD_BY_ID['chicken-biryani-light']?.contains_nuts, true);
  assert.equal(FOOD_BY_ID['strawberry-smoothie']?.contains_dairy, true);
  assert.equal(FOOD_BY_ID['strawberry-smoothie']?.contains_nuts, true);
  assert.equal(FOOD_BY_ID['hummus-plate']?.contains_gluten, true);
  assert.equal(FOOD_BY_ID['hummus-plate']?.contains_nuts, false);
  assert.equal(FOOD_BY_ID['chicken-teriyaki']?.contains_soy, true);

  // Recipe ingredient metadata alignment
  assert.equal(
    getFoodRecipeDetails(FOOD_BY_ID['avocado-egg-toast']!).ingredients.some(i =>
      i.toLowerCase().includes('sesame'),
    ),
    false,
  );
  assert.equal(
    getFoodRecipeDetails(FOOD_BY_ID['chocolate-whey-milk']!).ingredients.some(i =>
      i.toLowerCase().includes('almond'),
    ),
    false,
  );
  assert.equal(
    getFoodRecipeDetails(FOOD_BY_ID['whey-shake']!).ingredients.some(i =>
      i.toLowerCase().includes('almond'),
    ),
    false,
  );

  // Lacto-vegetarian must NEVER receive berry-pancakes (contains egg)
  const vegAllowed = FOODS.filter(f => isFoodAllowed(f, 'vegetarian', []));
  assert.equal(vegAllowed.some(f => f.id === 'berry-pancakes'), false);
  assert.equal(vegAllowed.some(f => f.contains_egg), false);

  // Bare keywords (not just "*-free") must exclude matching allergens
  assert.equal(isFoodAllowed(FOOD_BY_ID['overnight-oats']!, 'vegetarian', ['dairy']), false);
  assert.equal(isFoodAllowed(FOOD_BY_ID['chicken-teriyaki']!, 'non_vegetarian', ['soy']), false);
  assert.equal(isFoodAllowed(FOOD_BY_ID['chicken-quinoa-bowl']!, 'non_vegetarian', ['sesame']), false);

  // Multi-allergen vegan receives zero violating items
  const multiAllergens = [
    'nut-free',
    'peanut-free',
    'dairy-free',
    'gluten-free',
    'soy-free',
    'egg-free',
    'sesame-free',
  ];
  const veganMeals = getMealsForDay('vegan', multiAllergens, 0);
  for (const meal of veganMeals) {
    assert.ok(meal.food_id);
    const catalogFood = FOOD_BY_ID[meal.food_id!];
    assert.ok(catalogFood);
    assert.equal(isFoodAllowed(catalogFood, 'vegan', multiAllergens), true);
  }

  // Impossible/strict restrictions must NEVER leak unsafe fallback foods
  const strictSlotCandidates = foodsForSlot('breakfast', 'vegan', ['dairy', 'soy', 'gluten', 'nuts', 'peanut', 'sesame', 'oats']);
  for (const item of strictSlotCandidates) {
    assert.equal(isFoodAllowed(item, 'vegan', ['dairy', 'soy', 'gluten', 'nuts', 'peanut', 'sesame']), true);
  }
  const impossibleByAllergens = foodsForSlot('breakfast', 'vegan', [
    'dairy-free',
    'gluten-free',
    'nut-free',
    'peanut-free',
    'egg-free',
    'soy-free',
    'fish-free',
    'shellfish-free',
    'sesame-free',
  ]);
  for (const item of impossibleByAllergens) {
    assert.equal(item.vegan, true);
    assert.equal(item.contains_dairy, false);
    assert.equal(item.contains_gluten, false);
    assert.equal(item.contains_soy, false);
    assert.equal(item.contains_nuts, false);
  }
  const allAllergens = [
    'dairy-free',
    'gluten-free',
    'nut-free',
    'peanut-free',
    'egg-free',
    'soy-free',
    'fish-free',
    'shellfish-free',
    'sesame-free',
  ];
  const strictMeals = getMealsForDay('vegan', allAllergens, 0);
  const strictProfile = makeProfile({
    dietary_preference: 'vegan',
    food_preferences: allAllergens,
  });
  const validatedStrict = validateNutritionPlan({
    profile: strictProfile,
    meals: [
      ...strictMeals,
      // Inject an unsafe meal directly to test auto-remediation removal when safe candidate missing
      {
        meal_type: 'breakfast',
        food_id: 'overnight-oats',
        name: 'Overnight Protein Oats',
        description: 'Unsafe test meal',
        calories: 380,
        protein_g: 24,
        carbs_g: 48,
        fat_g: 9,
        completed: false,
      },
    ],
    safetyScreening: makeClearedScreening({ allergiesAndIntolerances: allAllergens }),
    autoRemediateMeals: true,
  });
  assert.equal(validatedStrict.report.allergenViolations.length, 0);
  assert.equal(
    validatedStrict.remediatedMeals.some(m => m.food_id === 'overnight-oats'),
    false,
  );
});

test('6. Safety decisions persist across profile edits, weight changes & midnight rollovers in storage', () => {
  localStorage.clear();
  const profile = makeProfile({
    sex: 'female',
    age: 30,
    height_cm: 168,
    weight_kg: 68,
    goal: 'fat_loss',
    dietary_preference: 'vegetarian',
    food_preferences: ['peanut-free', 'nut-free'],
  });
  const screening = makeClearedScreening({
    breastfeeding: true,
    allergiesAndIntolerances: ['peanut-free', 'nut-free'],
  });

  // Save state for YESTERDAY so loadAppState triggers midnight rollover for TODAY
  const yesterdayDate = new Date(Date.now() - 86400000);
  const yesterdayKey = getLocalDateKey(yesterdayDate);
  const yesterdayLog = createNutritionLogForDate(profile, yesterdayKey, screening);
  const stateToPersist = {
    profile,
    recoveryCheckins: [],
    workoutLogs: [],
    nutritionLogsByDate: {
      [yesterdayKey]: yesterdayLog,
    },
    habitsByDate: {},
    memories: [],
    progressEntries: [],
    progressPhotos: [],
    personalRecords: [],
    latestWeeklyReport: null,
    dailyUsage: { date: yesterdayKey, coach_messages_sent: 2 },
    joinedMissionIds: [],
    formSessions: [],
    circleState: {
      activeCircleName: 'Club',
      inviteCode: 'TEST',
      shareStreakOnly: true,
      posts: [],
    },
    videoAdminRecords: {},
    physiqueBlueprint: null,
    safetyScreening: screening,
  };
  saveAppState(stateToPersist);

  const rolledOver = loadAppState();
  const todayKey = getLocalDateKey();
  assert.equal(rolledOver.safetyScreening?.breastfeeding, true);
  assert.ok(rolledOver.nutritionLogsByDate[todayKey]);

  const rolledLog = rolledOver.nutritionLogsByDate[todayKey]!;
  const rolledReport = validateNutritionPlan({
    profile,
    meals: rolledLog.meals,
    caloriesTarget: rolledLog.calories_target,
    proteinTargetG: rolledLog.protein_target_g,
    safetyScreening: rolledOver.safetyScreening,
  }).report;

  // Breastfeeding must still block deficit after midnight rollover!
  assert.ok(rolledLog.calories_target >= rolledReport.eerRange.midpoint);
  assert.equal(rolledReport.allergenViolations.length, 0);
});
