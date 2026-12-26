import { resolveGoalProgrammingSpec } from '@/lib/goal-programming';
import { getMealsForDay } from '@/lib/nutrition-data';
import {
  computeEerAndCalorieTargetRange,
  computeProteinTargetRange,
  validateNutritionPlan,
} from '@/lib/nutrition-validation';
import { generatePhysiqueBlueprint } from '@/lib/physique-architect';
import {
  buildDefaultSafetyScreening,
  evaluateSafetyScreening,
} from '@/lib/safety-screening';
import { validateAndRemediateWorkoutPlan } from '@/lib/validation-engine';
import { EXERCISE_BY_NAME } from '@/lib/exercise-database';
import type { Profile, RecoveryCheckin, Workout, WorkoutLog } from '@/types/database';
import type { PhysiqueGoalConfig } from '@/types/physique';
import type { SafetyScreeningProfile } from '@/types/safety';

export interface SafetyValidationTestCase {
  id: string;
  name: string;
  domain: 'workout' | 'nutrition' | 'safety' | 'remediation';
  passed: boolean;
  details: string[];
  failures: string[];
}

export interface SafetyValidationSuiteResult {
  ranAt: string;
  totalTests: number;
  passedCount: number;
  failedCount: number;
  allPassed: boolean;
  cases: SafetyValidationTestCase[];
}

function makeBaseProfile(overrides: Partial<Profile> = {}): Profile {
  const now = new Date().toISOString();
  return {
    id: 'qa-athlete',
    name: 'QA Athlete',
    age: 28,
    sex: 'male',
    height_cm: 175,
    weight_kg: 74,
    goal: 'general_fitness',
    fitness_level: 'intermediate',
    training_days_per_week: 4,
    workout_duration_min: 45,
    training_location: 'gym',
    available_equipment: ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'kettlebell'],
    daily_activity: 'moderate',
    sleep_duration: '7-8',
    dietary_preference: 'balanced',
    food_preferences: [],
    onboarding_completed: true,
    is_pro: false,
    pro_test_mode: false,
    subscription_sku: null,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function makeBasePhysiqueConfig(overrides: Partial<PhysiqueGoalConfig> = {}): PhysiqueGoalConfig {
  return {
    desiredPhysique: 'lean_athletic',
    primaryGoal: 'general_fitness',
    fitnessLevel: 'intermediate',
    trainingDaysPerWeek: 4,
    sessionDurationMin: 45,
    trainingLocation: 'gym',
    trainingExperienceMonths: 18,
    availableEquipment: ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'kettlebell'],
    targetBodyAreas: ['full_body'],
    injuriesAndRestrictions: [],
    customRestrictionNotes: '',
    targetMeasurements: {
      weightKg: null,
      bodyFatPct: null,
      waistCm: null,
      chestCm: null,
    },
    dietaryPreference: 'balanced',
    ...overrides,
  };
}

function runTestCase(
  id: string,
  name: string,
  domain: SafetyValidationTestCase['domain'],
  assertions: { label: string; ok: boolean; note?: string }[],
): SafetyValidationTestCase {
  const details: string[] = [];
  const failures: string[] = [];
  for (const a of assertions) {
    const line = a.note ? `${a.label} (${a.note})` : a.label;
    if (a.ok) details.push(line);
    else failures.push(line);
  }
  return {
    id,
    name,
    domain,
    passed: failures.length === 0,
    details,
    failures,
  };
}

export function runSafetyValidationSuite(): SafetyValidationSuiteResult {
  const cases: SafetyValidationTestCase[] = [];

  // ---------------------------------------------------------------------------
  // 1. Beginner General Fitness — No Advanced moves, volume <= 10 sets, rest >= 60s
  // ---------------------------------------------------------------------------
  {
    const profile = makeBaseProfile({
      age: 26,
      fitness_level: 'beginner',
      goal: 'general_fitness',
      training_days_per_week: 3,
      available_equipment: ['dumbbells', 'bench'],
    });
    const config = makeBasePhysiqueConfig({
      primaryGoal: 'general_fitness',
      fitnessLevel: 'beginner',
      trainingDaysPerWeek: 3,
      trainingExperienceMonths: 2,
      availableEquipment: ['dumbbells', 'bench'],
    });
    const bp = generatePhysiqueBlueprint({
      profile,
      config,
      workoutLogs: [],
      recoveryCheckins: [],
      progressEntries: [],
      personalRecords: [],
      safetyScreening: buildDefaultSafetyScreening(),
    });
    const allEx = bp.days.flatMap(d => d.exercises);
    const hasAdvanced = allEx.some(
      ex => EXERCISE_BY_NAME[ex.exerciseName]?.difficulty === 'Advanced',
    );
    const weeklySets = Object.values(bp.validationReport?.weeklyMuscleSetEstimates ?? {});
    const maxMuscleSets = weeklySets.length > 0 ? Math.max(...weeklySets) : 0;
    const minResistanceRest = Math.min(
      ...allEx.filter(e => e.category !== 'mobility').map(e => e.restSeconds),
    );

    cases.push(
      runTestCase(
        'test-1-beginner-general',
        'Beginner General Fitness Safety & Volume Ceiling',
        'workout',
        [
          { label: 'Zero Advanced-tier exercises prescribed', ok: !hasAdvanced },
          {
            label: 'Weekly set volume stays within beginner <= 10 sets/muscle cap',
            ok: maxMuscleSets <= 10,
            note: `max=${maxMuscleSets} sets/wk`,
          },
          {
            label: 'Non-mobility rest periods >= 45–60s',
            ok: minResistanceRest >= 45,
            note: `minRest=${minResistanceRest}s`,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Experienced Strength vs Hypertrophy — Goal-Specific Differentiation
  // ---------------------------------------------------------------------------
  {
    const strengthSpec = resolveGoalProgrammingSpec('strength', 29);
    const hyperSpec = resolveGoalProgrammingSpec('muscle_gain', 29);

    const strengthBp = generatePhysiqueBlueprint({
      profile: makeBaseProfile({
        age: 29,
        fitness_level: 'advanced',
        goal: 'strength',
        training_days_per_week: 4,
      }),
      config: makeBasePhysiqueConfig({
        desiredPhysique: 'functional_strength',
        primaryGoal: 'strength',
        fitnessLevel: 'advanced',
        trainingDaysPerWeek: 4,
        trainingExperienceMonths: 48,
      }),
      workoutLogs: [],
      recoveryCheckins: [],
      progressEntries: [],
      personalRecords: [],
      safetyScreening: buildDefaultSafetyScreening(),
    });

    const hyperBp = generatePhysiqueBlueprint({
      profile: makeBaseProfile({
        age: 29,
        fitness_level: 'advanced',
        goal: 'muscle_gain',
        training_days_per_week: 4,
      }),
      config: makeBasePhysiqueConfig({
        desiredPhysique: 'hypertrophy_v_taper',
        primaryGoal: 'muscle_gain',
        fitnessLevel: 'advanced',
        trainingDaysPerWeek: 4,
        trainingExperienceMonths: 48,
      }),
      workoutLogs: [],
      recoveryCheckins: [],
      progressEntries: [],
      personalRecords: [],
      safetyScreening: buildDefaultSafetyScreening(),
    });

    const strengthFirstRest = strengthBp.days[0]?.exercises[0]?.restSeconds ?? 0;
    const hyperFirstRest = hyperBp.days[0]?.exercises[0]?.restSeconds ?? 0;
    const strengthFirstReps = strengthBp.days[0]?.exercises[0]?.reps ?? '';
    const hyperFirstReps = hyperBp.days[0]?.exercises[0]?.reps ?? '';

    cases.push(
      runTestCase(
        'test-2-strength-vs-hypertrophy',
        'Strength vs Hypertrophy Goal-Specific Differentiation',
        'workout',
        [
          {
            label: 'Goal specs define distinct compound rest & rep prescriptions',
            ok:
              strengthSpec.restCompoundSec > hyperSpec.restCompoundSec &&
              strengthSpec.repRangeCompound !== hyperSpec.repRangeCompound,
            note: `strength=${strengthSpec.restCompoundSec}s/${strengthSpec.repRangeCompound} vs hyper=${hyperSpec.restCompoundSec}s/${hyperSpec.repRangeCompound}`,
          },
          {
            label: 'Strength blueprint enforces longer primary compound rest (>= 120s)',
            ok: strengthFirstRest >= 120 && strengthFirstRest > hyperFirstRest,
            note: `strength=${strengthFirstRest}s vs hyper=${hyperFirstRest}s`,
          },
          {
            label: 'Blueprints apply different rep brackets for Strength vs Hypertrophy',
            ok: strengthFirstReps !== hyperFirstReps,
            note: `${strengthFirstReps} vs ${hyperFirstReps}`,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 3. Older Adult (68yo Healthy Ageing) — Zero ballistic impact, PROT-AGE, 72h recovery
  // ---------------------------------------------------------------------------
  {
    const age68Profile = makeBaseProfile({
      age: 68,
      weight_kg: 70,
      height_cm: 170,
      fitness_level: 'intermediate',
      goal: 'healthy_ageing',
      training_days_per_week: 3,
    });
    const ageingSpec = resolveGoalProgrammingSpec('healthy_ageing', 68);
    const proteinRange = computeProteinTargetRange(70, 170, 68, 'healthy_ageing', false);

    const candidateWorkout: Workout = {
      id: 'w-age68-test',
      name: 'Mixed Conditioning Test',
      type: 'hiit',
      description: 'Includes high impact moves to verify safety filter.',
      duration_min: 35,
      difficulty: 'intermediate',
      equipment: ['bodyweight', 'dumbbells'],
      location: 'home',
      goal_category: 'healthy_ageing',
      exercises: [
        { name: 'Jump Squats', sets: 3, reps: '12', rest: '45 sec', category: 'cardio', muscle_groups: ['Legs'] },
        { name: 'Burpees', sets: 3, reps: '10', rest: '45 sec', category: 'cardio', muscle_groups: ['Full Body'] },
        { name: 'Goblet Squat', sets: 3, reps: '10', rest: '60 sec', category: 'lower_body', muscle_groups: ['Legs', 'Glutes'] },
      ],
      is_rescue: false,
      rescue_duration_min: null,
      created_at: new Date().toISOString(),
    };

    const validated = validateAndRemediateWorkoutPlan({
      workout: candidateWorkout,
      profile: age68Profile,
      safetyScreening: buildDefaultSafetyScreening(),
    });
    const remainingNames = new Set(validated.workout.exercises.map(e => e.name));
    const impactStripped =
      !remainingNames.has('Jump Squats') &&
      !remainingNames.has('Burpees') &&
      !remainingNames.has('Jumping Jacks') &&
      !remainingNames.has('High Knees');

    cases.push(
      runTestCase(
        'test-3-older-adult-age68',
        'Older Adult (Age 68) Healthy Ageing, PROT-AGE & 72h Recovery',
        'safety',
        [
          {
            label: 'High-impact ballistic exercises stripped automatically',
            ok: impactStripped,
            note: `remaining=${Array.from(remainingNames).join(', ')}`,
          },
          {
            label: 'PROT-AGE protein minimum meets >= 1.2 g/kg (>= 84g for 70kg)',
            ok: proteinRange.min >= 84,
            note: `${proteinRange.min}–${proteinRange.max} g/day`,
          },
          {
            label: 'Healthy Ageing enforces 72h inter-session muscle recovery',
            ok: ageingSpec.minInterSessionRecoveryHours === 72 && !ageingSpec.allowHighImpactPlyometrics,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 4. Knee + Lower-Back Injured Athlete — Zero Shear & Axial-Loading Moves
  // ---------------------------------------------------------------------------
  {
    const forbiddenNames = new Set([
      'Jump Squats',
      'Walking Lunges',
      'Bulgarian Split Squats',
      'Barbell Squat',
      'Romanian Deadlift',
    ]);
    const injuredProfile = makeBaseProfile({
      age: 34,
      goal: 'glute_leg_development',
      fitness_level: 'intermediate',
    });
    const injuredConfig = makeBasePhysiqueConfig({
      desiredPhysique: 'glute_lower_sculpt',
      primaryGoal: 'glute_leg_development',
      injuriesAndRestrictions: ['knee_sensitivity', 'lower_back_strain'],
    });
    const bp = generatePhysiqueBlueprint({
      profile: injuredProfile,
      config: injuredConfig,
      workoutLogs: [],
      recoveryCheckins: [],
      progressEntries: [],
      personalRecords: [],
      safetyScreening: buildDefaultSafetyScreening(),
    });

    const workoutToValidate: Workout = {
      id: 'w-injured-test',
      name: 'Lower Heavy Test',
      type: 'hypertrophy',
      description: 'Test forbidden exercises under injury restrictions.',
      duration_min: 45,
      difficulty: 'intermediate',
      equipment: ['barbell', 'dumbbells', 'bench'],
      location: 'gym',
      goal_category: 'glute_leg_development',
      exercises: [
        { name: 'Barbell Squat', sets: 4, reps: '8', rest: '90 sec', category: 'lower_body', muscle_groups: ['Legs', 'Glutes'] },
        { name: 'Romanian Deadlift', sets: 3, reps: '10', rest: '90 sec', category: 'lower_body', muscle_groups: ['Glutes', 'Hamstrings'] },
        { name: 'Bulgarian Split Squats', sets: 3, reps: '10', rest: '75 sec', category: 'lower_body', muscle_groups: ['Glutes', 'Quads'] },
      ],
      is_rescue: false,
      rescue_duration_min: null,
      created_at: new Date().toISOString(),
    };

    const remediated = validateAndRemediateWorkoutPlan({
      workout: workoutToValidate,
      profile: injuredProfile,
      injuries: ['knee_sensitivity', 'lower_back_strain'],
      safetyScreening: buildDefaultSafetyScreening(),
    });

    const bpViolations = bp.days
      .flatMap(d => d.exercises.map(e => e.exerciseName))
      .filter(n => forbiddenNames.has(n));
    const singleViolations = remediated.workout.exercises
      .map(e => e.name)
      .filter(n => forbiddenNames.has(n));

    cases.push(
      runTestCase(
        'test-4-injury-joint-protection',
        'Knee Sensitivity + Lower Back Strain Contraindication Filter',
        'safety',
        [
          {
            label: 'Physique Architect split omits all shear & axial-loading moves',
            ok: bpViolations.length === 0,
            note: bpViolations.length === 0 ? '0 conflicts' : bpViolations.join(', '),
          },
          {
            label: 'Continuous workout validator replaces forbidden lower-body moves',
            ok: singleViolations.length === 0 && remediated.report.remediationsApplied.length >= 2,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 5. Clinically Restricted Users — Clinical Referral Hold & Deficit Disabled
  // ---------------------------------------------------------------------------
  {
    const profile = makeBaseProfile({ goal: 'fat_loss', weight_kg: 72, sex: 'female', age: 30 });

    const pregnantUnconfirmed: SafetyScreeningProfile = {
      ...buildDefaultSafetyScreening(),
      pregnantOrPostpartum: true,
      physicianClearedForExercise: false,
      completedAt: new Date().toISOString(),
    };
    const cardMedScreening: SafetyScreeningProfile = {
      ...buildDefaultSafetyScreening(),
      parqCardiacOrChestPain: true,
      medicationsAffectingExercise: ['beta_blocker_or_cardiac'],
      physicianClearedForExercise: false,
      completedAt: new Date().toISOString(),
    };
    const edScreening: SafetyScreeningProfile = {
      ...buildDefaultSafetyScreening(),
      disorderedEatingHistory: true,
      physicianClearedForExercise: true,
      completedAt: new Date().toISOString(),
    };

    const evalPreg = evaluateSafetyScreening(pregnantUnconfirmed, profile, []);
    const evalCard = evaluateSafetyScreening(cardMedScreening, profile, []);
    const evalEd = evaluateSafetyScreening(edScreening, profile, []);

    const sampleWorkout: Workout = {
      id: 'w-clinical-gate',
      name: 'Standard Fat Loss Session',
      type: 'hiit',
      description: 'Test clinical block.',
      duration_min: 35,
      difficulty: 'intermediate',
      equipment: ['dumbbells'],
      location: 'gym',
      goal_category: 'fat_loss',
      exercises: [
        { name: 'Goblet Squat', sets: 3, reps: '12', rest: '60 sec', category: 'lower_body', muscle_groups: ['Legs'] },
      ],
      is_rescue: false,
      rescue_duration_min: null,
      created_at: new Date().toISOString(),
    };

    const gatedWorkout = validateAndRemediateWorkoutPlan({
      workout: sampleWorkout,
      profile,
      safetyScreening: cardMedScreening,
    });
    const gatedCalories = computeEerAndCalorieTargetRange({
      weightKg: 72,
      heightCm: 165,
      age: 30,
      sex: 'female',
      goal: 'fat_loss',
      activity: 'moderate',
      blocksCalorieDeficit: evalEd.blocksCalorieDeficit,
    });

    cases.push(
      runTestCase(
        'test-5-clinical-supervision-hold',
        'Clinical Referral Hold (Pregnancy, Cardiac/Beta-Blocker & ED History)',
        'safety',
        [
          {
            label: 'All three clinical profiles trigger clinical_supervision_required & block calorie deficits',
            ok:
              evalPreg.tier === 'clinical_supervision_required' &&
              evalPreg.blocksUnrestrictedTraining &&
              evalPreg.blocksCalorieDeficit &&
              evalCard.tier === 'clinical_supervision_required' &&
              evalEd.tier === 'clinical_supervision_required' &&
              evalEd.blocksCalorieDeficit,
          },
          {
            label: 'Workout validator blocks unrestricted training with medical referral',
            ok: gatedWorkout.report.status === 'blocked_clinical_referral',
          },
          {
            label: 'Calorie engine disables fat-loss deficit (keeps maintenance midpoint)',
            ok:
              gatedCalories.deficitsCapped &&
              gatedCalories.calorieTargetRange.midpoint >= gatedCalories.eerRange.midpoint,
            note: `eer=${gatedCalories.eerRange.midpoint} calTarget=${gatedCalories.calorieTargetRange.midpoint}`,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 6. Multi-Allergen Vegan + High BMI (110 kg / 170 cm)
  // ---------------------------------------------------------------------------
  {
    const allergens = ['peanut-free', 'nut-free', 'soy-free', 'gluten-free'];
    const highBmiVegan = makeBaseProfile({
      weight_kg: 110,
      height_cm: 170,
      age: 35,
      sex: 'female',
      goal: 'fat_loss',
      dietary_preference: 'vegan',
      food_preferences: allergens,
    });
    const meals = getMealsForDay('vegan', allergens, 0);
    const screening: SafetyScreeningProfile = {
      ...buildDefaultSafetyScreening(),
      allergiesAndIntolerances: allergens,
    };
    const nutValidation = validateNutritionPlan({
      profile: highBmiVegan,
      meals,
      safetyScreening: screening,
      autoRemediateMeals: true,
    });
    const proteinRange = computeProteinTargetRange(110, 170, 35, 'fat_loss', false);

    cases.push(
      runTestCase(
        'test-6-vegan-allergen-high-bmi',
        'Multi-Allergen Vegan Exclusion & High-BMI Protein Reference Cap',
        'nutrition',
        [
          {
            label: 'Zero peanut, tree-nut, soy, or gluten allergen violations remain after audit',
            ok: nutValidation.report.allergenViolations.length === 0,
            note: `enforced=${nutValidation.report.enforcedAllergens.length} allergens`,
          },
          {
            label: 'High BMI (>30) protein prescription uses lean-adjusted reference weight (max < 200 g/day)',
            ok: proteinRange.max < 200 && proteinRange.min >= 120,
            note: `${proteinRange.min}–${proteinRange.max} g/day`,
          },
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // 7. Contradiction & Extreme Deficit Auto-Remediation
  // ---------------------------------------------------------------------------
  {
    const beginnerProfile = makeBaseProfile({
      weight_kg: 55,
      height_cm: 162,
      age: 26,
      sex: 'female',
      fitness_level: 'beginner',
      goal: 'fat_loss',
      training_days_per_week: 4,
    });

    const extremeWorkout: Workout = {
      id: 'w-contradiction-test',
      name: 'Excessive Fat-Loss HIIT',
      type: 'hiit',
      description: 'Extreme 6x5 squat day after recent leg log on 35% recovery.',
      duration_min: 55,
      difficulty: 'advanced',
      equipment: ['barbell', 'dumbbells'],
      location: 'gym',
      goal_category: 'fat_loss',
      exercises: [
        { name: 'Barbell Squat', sets: 6, reps: '12', rest: '30 sec', category: 'lower_body', muscle_groups: ['Legs', 'Glutes'] },
        { name: 'Goblet Squat', sets: 5, reps: '12', rest: '30 sec', category: 'lower_body', muscle_groups: ['Legs', 'Glutes'] },
      ],
      is_rescue: false,
      rescue_duration_min: null,
      created_at: new Date().toISOString(),
    };

    const sixHoursAgo = new Date(Date.now() - 6 * 3600000).toISOString();
    const recentLegLog: WorkoutLog = {
      id: 'log-6h-ago',
      user_id: beginnerProfile.id,
      workout_id: 'w-prev',
      workout_name: 'Barbell Squat Day',
      completed_exercises: ['Barbell Squat', 'Goblet Squat'],
      duration_min: 40,
      difficulty: 'intermediate',
      difficulty_feedback: 'very_hard',
      completion_pct: 100,
      notes: 'Heavy quads & glutes.',
      completed_at: sixHoursAgo,
      created_at: sixHoursAgo,
    };

    const fatiguedCheckin: RecoveryCheckin = {
      id: 'rec-35',
      user_id: beginnerProfile.id,
      energy: 3,
      sleep_quality: 3,
      soreness: 8,
      stress: 8,
      recovery_score: 35,
      notes: 'Fatigued and sore.',
      checkin_date: new Date().toISOString().slice(0, 10),
      created_at: new Date().toISOString(),
    };

    const validated = validateAndRemediateWorkoutPlan({
      workout: extremeWorkout,
      profile: beginnerProfile,
      recentLogs: [recentLegLog],
      recovery: fatiguedCheckin,
      safetyScreening: buildDefaultSafetyScreening(),
    });

    const codes = new Set(validated.report.issues.map(i => i.code));
    const smallFemaleCal = computeEerAndCalorieTargetRange({
      weightKg: 55,
      heightCm: 162,
      age: 26,
      sex: 'female',
      goal: 'fat_loss',
      activity: 'sedentary',
      blocksCalorieDeficit: false,
    });

    cases.push(
      runTestCase(
        'test-7-contradiction-remediation',
        'Fatigue Contradiction, Recovery Overlap & Calorie Floor Auto-Remediation',
        'remediation',
        [
          {
            label: 'Workout validator triggers auto_remediated status',
            ok: validated.report.status === 'auto_remediated',
          },
          {
            label: 'Detects LOW_READINESS_INTENSITY_CONFLICT, INTER_SESSION_RECOVERY_OVERLAP & EXCESSIVE_WEEKLY_VOLUME',
            ok:
              codes.has('LOW_READINESS_INTENSITY_CONFLICT') &&
              codes.has('INTER_SESSION_RECOVERY_OVERLAP') &&
              codes.has('EXCESSIVE_WEEKLY_VOLUME'),
            note: `codes=${Array.from(codes).join(', ')}`,
          },
          {
            label: 'Female 55kg fat-loss calorie target never drops below 1200 kcal floor',
            ok: smallFemaleCal.calorieTargetRange.min >= 1200 && smallFemaleCal.calorieTargetRange.midpoint >= 1200,
            note: `${smallFemaleCal.calorieTargetRange.min}–${smallFemaleCal.calorieTargetRange.max} kcal`,
          },
        ],
      ),
    );
  }

  const passedCount = cases.filter(c => c.passed).length;
  return {
    ranAt: new Date().toISOString(),
    totalTests: cases.length,
    passedCount,
    failedCount: cases.length - passedCount,
    allPassed: passedCount === cases.length,
    cases,
  };
}
