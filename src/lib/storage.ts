import type {
  CoachMemory,
  DailyUsage,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  WorkoutLog,
} from '@/types/database';
import {
  getMealsForDay,
  sumMacros,
} from '@/lib/nutrition-data';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';
import {
  DEFAULT_PROFESSIONAL_REVIEW_ITEMS,
  mergeProfessionalReviews,
} from '@/lib/professional-review';
import {
  evaluateSafetyScreening,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';
import { computeUnifiedNutritionTargets } from '@/lib/nutrition-targets';
import { validateNutritionPlan } from '@/lib/nutrition-validation';
import { reoptimizeMealPortionsForTargets } from '@/lib/meal-planner';
import type { StoredPhysiqueBlueprint } from '@/types/physique';
import type { ProfessionalReviewItem, SafetyScreeningProfile } from '@/types/safety';
import type { WearableMetric } from '@/lib/health-connect';
import type { ExerciseMasteryRecord } from '@/lib/exercise-mastery';

export type { ExerciseMasteryRecord, WearableMetric };

const STORAGE_KEY = 'transform_ai_state_v2';
const USER_ID = 'local-athlete';

export const IS_FREE_BETA_MODE = true;

export const FREE_TIER_LIMITS = {
  maxDailyWorkouts: 1,
  maxDailyMealsLogged: 2,
  maxDailyCoachMessages: 3,
};

export interface FormAnalysisRecord {
  id: string;
  exerciseName: string;
  postureScore: number;
  repCount: number;
  readinessStatus: string;
  cues: string[];
  createdAt: string;
}

export interface CirclePost {
  id: string;
  author: string;
  note: string;
  metric: string;
  createdAt: string;
}

export interface FitnessCircleState {
  activeCircleName: string;
  inviteCode: string;
  shareStreakOnly: boolean;
  posts: CirclePost[];
}

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDayIndex(): number {
  const now = new Date();
  const localMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.floor(localMidnight / 86400000);
}

export interface DailyHabitsRecord {
  meditationDone: boolean;
  meditationMinutes: number;
  mobilityDone: boolean;
  stepsCount: number;
}

export const DEFAULT_DAILY_HABITS: DailyHabitsRecord = {
  meditationDone: false,
  meditationMinutes: 10,
  mobilityDone: false,
  stepsCount: 3000,
};

export interface ProgressPhoto {
  id: string;
  imageDataUrl: string;
  storagePath?: string | null;
  storageBackend?: 'firebase_storage' | 'firestore_compressed';
  date: string;
  weightKg: number | null;
  label: 'Front' | 'Side' | 'Back' | 'Physique Check';
  notes: string;
}

export interface PersonalRecord {
  id: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimated1RmKg: number;
  achievedAt: string;
}

export interface WeeklyAiReport {
  generatedAt: string;
  headline: string;
  consistencySummary: string;
  strengthProgress: string;
  nutritionAdherence: string;
  recoveryGuidance: string;
  nextWeekFocus: string;
  actionItems: string[];
}

export interface AppState {
  profile: Profile;
  recoveryCheckins: RecoveryCheckin[];
  workoutLogs: WorkoutLog[];
  savedWorkoutPlans?: import('@/types/database').Workout[];
  nutritionLogsByDate: Record<string, NutritionLog>;
  habitsByDate: Record<string, DailyHabitsRecord>;
  memories: CoachMemory[];
  progressEntries: ProgressEntry[];
  progressPhotos: ProgressPhoto[];
  personalRecords: PersonalRecord[];
  latestWeeklyReport: WeeklyAiReport | null;
  dailyUsage: DailyUsage;
  joinedMissionIds: string[];
  formSessions: FormAnalysisRecord[];
  circleState: FitnessCircleState;
  videoAdminRecords: Record<string, ExerciseVideoAdminRecord>;
  physiqueBlueprint?: StoredPhysiqueBlueprint | null;
  safetyScreening?: SafetyScreeningProfile;
  professionalReviews?: ProfessionalReviewItem[];
  wearableMetrics?: WearableMetric[];
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
}

export function buildDefaultProfile(): Profile {
  const now = new Date().toISOString();
  return {
    id: USER_ID,
    name: 'Aarav Sharma',
    age: 28,
    sex: 'male',
    height_cm: 176,
    weight_kg: 76,
    goal: 'fat_loss',
    fitness_level: 'intermediate',
    training_days_per_week: 4,
    workout_duration_min: 40,
    training_location: 'gym',
    available_equipment: ['barbell', 'dumbbells', 'bench', 'pullup_bar', 'kettlebell'],
    daily_activity: 'moderate',
    sleep_duration: '7-8',
    dietary_preference: 'non_vegetarian',
    food_preferences: [],
    onboarding_completed: false,
    is_pro: false,
    pro_test_mode: false,
    subscription_sku: null,
    terms_accepted_version: null,
    terms_accepted_at: null,
    privacy_accepted_version: null,
    checkout_terms_accepted_version: null,
    checkout_terms_accepted_at: null,
    created_at: now,
    updated_at: now,
  };
}

function buildDefaultCircleState(): FitnessCircleState {
  const now = new Date().toISOString();
  return {
    activeCircleName: 'Mumbai Morning Strength Club',
    inviteCode: 'PHX-9042',
    shareStreakOnly: true,
    posts: [
      {
        id: 'circle-post-1',
        author: 'Rohan M.',
        note: 'Completed Lower Body Foundation before sunrise. Kept rest strictly at 75s.',
        metric: '45 min · 4-day streak',
        createdAt: now,
      },
      {
        id: 'circle-post-2',
        author: 'Ananya K.',
        note: 'Hit 122g vegetarian protein today with moong dal chilla & paneer bhurji.',
        metric: '100% protein target',
        createdAt: now,
      },
    ],
  };
}

export function getDayIndexForDateKey(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const localMidnight = new Date(year, month, day).getTime();
    if (Number.isFinite(localMidnight)) {
      return Math.floor(localMidnight / 86400000);
    }
  }
  return getDayIndex();
}

export function createNutritionLogForDate(
  profile: Profile,
  dateKey: string,
  safetyScreening?: SafetyScreeningProfile | null,
): NutritionLog {
  const now = new Date().toISOString();
  const dayIdx = getDayIndexForDateKey(dateKey);
  const normalizedScreening = normalizeSafetyScreening(
    safetyScreening,
    profile.food_preferences ?? [],
  );
  const combinedFoodPreferences = Array.from(
    new Set([
      ...(profile.food_preferences ?? []),
      ...(normalizedScreening.allergiesAndIntolerances ?? []),
    ]),
  );
  const effectiveProfile: Profile = {
    ...profile,
    food_preferences: combinedFoodPreferences,
  };

  const unified = computeUnifiedNutritionTargets({
    profile: effectiveProfile,
    safetyScreening: normalizedScreening,
  });

  const candidateMeals = getMealsForDay({
    dietaryPreference: effectiveProfile.dietary_preference ?? 'balanced',
    foodPreferences: combinedFoodPreferences,
    dayIndex: dayIdx,
    goal: unified.goal,
    caloriesTarget: unified.caloriesTarget,
    proteinTargetG: unified.proteinTargetG,
    dailyCarbLimitG: unified.ketoCarbLimitG,
  });
  const validated = validateNutritionPlan({
    profile: effectiveProfile,
    meals: candidateMeals,
    caloriesTarget: unified.caloriesTarget,
    proteinTargetG: unified.proteinTargetG,
    safetyScreening: normalizedScreening,
    autoRemediateMeals: true,
  });

  return {
    id: `nut-${dateKey}`,
    user_id: USER_ID,
    log_date: dateKey,
    meals: validated.remediatedMeals,
    protein_target_g: unified.proteinTargetG,
    protein_consumed_g: 0,
    water_target_ml: unified.waterTargetMl,
    water_consumed_ml: 750,
    calories_target: unified.caloriesTarget,
    calories_consumed: 0,
    created_at: now,
    updated_at: now,
  };
}

export function recalculateNutritionLogForTargets(
  log: NutritionLog,
  profile: Profile,
  safetyScreening?: SafetyScreeningProfile | null,
  overrides?: { caloriesTarget?: number; proteinTargetG?: number; waterTargetMl?: number },
): NutritionLog {
  const normalizedScreening = normalizeSafetyScreening(
    safetyScreening,
    profile.food_preferences ?? [],
  );
  const combinedFoodPreferences = Array.from(
    new Set([
      ...(profile.food_preferences ?? []),
      ...(normalizedScreening.allergiesAndIntolerances ?? []),
    ]),
  );
  const effectiveProfile: Profile = {
    ...profile,
    food_preferences: combinedFoodPreferences,
  };

  const unified = computeUnifiedNutritionTargets({
    profile: effectiveProfile,
    safetyScreening: normalizedScreening,
    caloriesTargetOverride: overrides?.caloriesTarget ?? null,
    proteinTargetOverride: overrides?.proteinTargetG ?? null,
    waterTargetOverride: overrides?.waterTargetMl ?? log.water_target_ml,
  });

  const targetCalories = unified.caloriesTarget;
  const targetProtein = unified.proteinTargetG;
  const nextWaterTarget = unified.waterTargetMl;
  const isLowProteinCap = unified.hasRenal || unified.safetyEval.blocksHighProteinPrescription;

  let optimizedMeals = reoptimizeMealPortionsForTargets({
    meals: log.meals,
    caloriesTarget: targetCalories,
    proteinTargetG: targetProtein,
    profile: effectiveProfile,
    dayIndex: getDayIndexForDateKey(log.log_date),
    isLowProteinCap,
    dailyCarbLimitG: unified.ketoCarbLimitG,
  });

  // If all meals are still uncompleted catalog meals and portion scaling alone exceeds +-12% error
  // (or exceeds daily keto carb ceiling), refresh dish selection cleanly.
  const hasLockedOrCustomMeals = log.meals.some(
    m =>
      m.completed ||
      m.nutrition_source === 'ai_photo_estimate' ||
      m.nutrition_source === 'manual_entry',
  );
  if (!hasLockedOrCustomMeals) {
    const optTotals = sumMacros(optimizedMeals);
    const calErr = Math.abs(optTotals.calories - targetCalories) / Math.max(1, targetCalories);
    const proErr = Math.abs(optTotals.protein_g - targetProtein) / Math.max(1, targetProtein);
    const ketoOver = unified.ketoCarbLimitG !== null && optTotals.carbs_g > unified.ketoCarbLimitG;
    if (calErr > 0.12 || proErr > 0.12 || ketoOver) {
      const freshMeals = getMealsForDay({
        dietaryPreference: effectiveProfile.dietary_preference ?? 'balanced',
        foodPreferences: combinedFoodPreferences,
        dayIndex: getDayIndexForDateKey(log.log_date),
        goal: unified.goal,
        caloriesTarget: targetCalories,
        proteinTargetG: targetProtein,
        dailyCarbLimitG: unified.ketoCarbLimitG,
      });
      const freshTotals = sumMacros(freshMeals);
      const freshCalErr =
        Math.abs(freshTotals.calories - targetCalories) / Math.max(1, targetCalories);
      const freshProErr =
        Math.abs(freshTotals.protein_g - targetProtein) / Math.max(1, targetProtein);
      const freshKetoOver =
        unified.ketoCarbLimitG !== null && freshTotals.carbs_g > unified.ketoCarbLimitG;
      if ((ketoOver && !freshKetoOver) || (!freshKetoOver && freshCalErr + freshProErr < calErr + proErr)) {
        optimizedMeals = freshMeals;
      }
    }
  }

  const updatedLog = recalculateNutritionTotals({
    ...log,
    meals: optimizedMeals,
    calories_target: targetCalories,
    protein_target_g: targetProtein,
    water_target_ml: nextWaterTarget,
  });

  return enforceNutritionLogSafety(updatedLog, effectiveProfile, normalizedScreening);
}

export function enforceNutritionLogSafety(
  log: NutritionLog,
  profile: Profile,
  safetyScreening?: SafetyScreeningProfile | null,
): NutritionLog {
  const normalizedScreening = normalizeSafetyScreening(
    safetyScreening,
    profile.food_preferences ?? [],
  );
  const combinedFoodPreferences = Array.from(
    new Set([
      ...(profile.food_preferences ?? []),
      ...(normalizedScreening.allergiesAndIntolerances ?? []),
    ]),
  );
  const effectiveProfile: Profile = {
    ...profile,
    food_preferences: combinedFoodPreferences,
  };

  const safetyEval = evaluateSafetyScreening(normalizedScreening, effectiveProfile, []);
  const validated = validateNutritionPlan({
    profile: effectiveProfile,
    meals: log.meals,
    caloriesTarget: log.calories_target,
    proteinTargetG: log.protein_target_g,
    safetyScreening: normalizedScreening,
    autoRemediateMeals: true,
  });

  const sexCalorieFloor = effectiveProfile.sex === 'female' ? 1200 : 1500;
  let nextCalories =
    Number.isFinite(log.calories_target) && log.calories_target > 0
      ? Math.round(log.calories_target)
      : validated.report.calorieTargetRange.midpoint;

  if (safetyEval.blocksCalorieDeficit) {
    nextCalories = Math.max(
      nextCalories,
      validated.report.calorieTargetRange.midpoint,
      validated.report.eerRange.midpoint,
    );
  }
  nextCalories = Math.max(sexCalorieFloor, nextCalories);

  let nextProtein =
    Number.isFinite(log.protein_target_g) && log.protein_target_g > 0
      ? Math.round(log.protein_target_g)
      : validated.report.proteinTargetRange.midpoint;

  if (safetyEval.blocksHighProteinPrescription) {
    if (
      nextProtein > validated.report.proteinTargetRange.max ||
      nextProtein < validated.report.proteinTargetRange.min
    ) {
      nextProtein = validated.report.proteinTargetRange.midpoint;
    }
  }
  nextProtein = Math.max(40, nextProtein);

  const nextWater =
    Number.isFinite(log.water_target_ml) && log.water_target_ml > 0
      ? Math.round(log.water_target_ml)
      : validated.report.hydrationRange.midpoint;

  const mealsChanged =
    validated.remediatedMeals.length !== log.meals.length ||
    validated.remediatedMeals.some((m, idx) => m !== log.meals[idx]);

  if (
    !mealsChanged &&
    nextCalories === log.calories_target &&
    nextProtein === log.protein_target_g &&
    nextWater === log.water_target_ml
  ) {
    return log;
  }

  const completed = validated.remediatedMeals.filter(m => m.completed);
  const totals = sumMacros(completed);

  return {
    ...log,
    meals: validated.remediatedMeals,
    calories_target: nextCalories,
    protein_target_g: nextProtein,
    water_target_ml: nextWater,
    calories_consumed: Math.round(totals.calories),
    protein_consumed_g: Math.round(totals.protein_g * 10) / 10,
    updated_at: new Date().toISOString(),
  };
}

export function recalculateNutritionTotals(log: NutritionLog): NutritionLog {
  const completed = log.meals.filter(m => m.completed);
  const totals = sumMacros(completed);
  return {
    ...log,
    calories_consumed: Math.round(totals.calories),
    protein_consumed_g: Math.round(totals.protein_g * 10) / 10,
    updated_at: new Date().toISOString(),
  };
}

function buildInitialState(): AppState {
  const profile = buildDefaultProfile();
  const today = getLocalDateKey();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateKey(yesterdayDate);

  const twoDaysAgoDate = new Date();
  twoDaysAgoDate.setDate(twoDaysAgoDate.getDate() - 2);

  const initialSafetyScreening = normalizeSafetyScreening(
    null,
    profile.food_preferences ?? [],
  );

  return {
    profile,
    recoveryCheckins: [
      {
        id: 'rec-initial',
        user_id: USER_ID,
        energy: 8,
        sleep_quality: 8,
        soreness: 3,
        stress: 3,
        recovery_score: 75,
        notes: 'Slept solidly and feeling ready for compound work.',
        checkin_date: today,
        created_at: new Date().toISOString(),
      },
    ],
    workoutLogs: [
      {
        id: 'log-seed-1',
        user_id: USER_ID,
        workout_id: 'w-metabolic-recomp',
        workout_name: 'Metabolic Recomposition Circuit',
        completed_exercises: ['Goblet Squat', 'Push-Ups', 'Dumbbell Rows', 'Kettlebell Swing'],
        duration_min: 35,
        difficulty: 'intermediate',
        difficulty_feedback: 'good',
        completion_pct: 100,
        notes: 'Clean pace across all circuits.',
        completed_at: twoDaysAgoDate.toISOString(),
        created_at: twoDaysAgoDate.toISOString(),
      },
    ],
    nutritionLogsByDate: {
      [today]: createNutritionLogForDate(profile, today, initialSafetyScreening),
    },
    habitsByDate: {
      [today]: { ...DEFAULT_DAILY_HABITS },
    },
    memories: [
      {
        id: 'mem-duration',
        user_id: USER_ID,
        memory_type: 'preference',
        memory_key: 'preferred_duration',
        memory_value: 40,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'mem-style',
        user_id: USER_ID,
        memory_type: 'preference',
        memory_key: 'preferred_training_style',
        memory_value: 'progressive strength & metabolic conditioning',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    progressEntries: [
      {
        id: 'prog-1',
        user_id: USER_ID,
        weight_kg: 77.2,
        body_fat_pct: 18.4,
        muscle_mass_kg: 34.8,
        waist_cm: 83,
        chest_cm: 101,
        notes: 'Baseline check-in',
        entry_date: yesterday,
        created_at: yesterdayDate.toISOString(),
      },
      {
        id: 'prog-2',
        user_id: USER_ID,
        weight_kg: 76.0,
        body_fat_pct: 17.8,
        muscle_mass_kg: 35.1,
        waist_cm: 82,
        chest_cm: 101.5,
        notes: 'Feeling leaner and stronger',
        entry_date: today,
        created_at: new Date().toISOString(),
      },
    ],
    progressPhotos: [],
    personalRecords: [
      {
        id: 'pr-seed-squat',
        exerciseName: 'Goblet Squat',
        weightKg: 28,
        reps: 10,
        estimated1RmKg: 37.3,
        achievedAt: twoDaysAgoDate.toISOString(),
      },
      {
        id: 'pr-seed-press',
        exerciseName: 'Bench Press',
        weightKg: 65,
        reps: 6,
        estimated1RmKg: 78,
        achievedAt: twoDaysAgoDate.toISOString(),
      },
    ],
    latestWeeklyReport: null,
    dailyUsage: {
      date: today,
      coach_messages_sent: 0,
    },
    joinedMissionIds: ['mission-consistency-7'],
    formSessions: [],
    circleState: buildDefaultCircleState(),
    videoAdminRecords: {},
    physiqueBlueprint: null,
    safetyScreening: normalizeSafetyScreening(null, profile.food_preferences ?? []),
    professionalReviews: DEFAULT_PROFESSIONAL_REVIEW_ITEMS.map(item => ({ ...item })),
    wearableMetrics: [],
    exerciseMastery: {},
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = buildInitialState();
    const today = getLocalDateKey();
    const profile = parsed.profile ?? defaults.profile;
    const safetyScreening = normalizeSafetyScreening(
      parsed.safetyScreening,
      profile.food_preferences ?? [],
    );
    const nutritionLogsByDate = { ...(parsed.nutritionLogsByDate ?? {}) };
    if (!nutritionLogsByDate[today]) {
      nutritionLogsByDate[today] = createNutritionLogForDate(
        profile,
        today,
        safetyScreening,
      );
    } else {
      nutritionLogsByDate[today] = enforceNutritionLogSafety(
        nutritionLogsByDate[today],
        profile,
        safetyScreening,
      );
    }
    const dailyUsage =
      !parsed.dailyUsage || parsed.dailyUsage.date !== today
        ? { date: today, coach_messages_sent: 0 }
        : parsed.dailyUsage;

    const habitsByDate = parsed.habitsByDate ?? {};
    if (!habitsByDate[today]) {
      habitsByDate[today] = { ...DEFAULT_DAILY_HABITS };
    }

    return {
      profile,
      recoveryCheckins: parsed.recoveryCheckins ?? defaults.recoveryCheckins,
      workoutLogs: parsed.workoutLogs ?? defaults.workoutLogs,
      nutritionLogsByDate,
      habitsByDate,
      memories: parsed.memories ?? defaults.memories,
      progressEntries: parsed.progressEntries ?? defaults.progressEntries,
      progressPhotos: Array.isArray(parsed.progressPhotos) ? parsed.progressPhotos : [],
      personalRecords: Array.isArray(parsed.personalRecords)
        ? parsed.personalRecords
        : defaults.personalRecords,
      latestWeeklyReport: parsed.latestWeeklyReport ?? null,
      dailyUsage,
      joinedMissionIds: parsed.joinedMissionIds ?? defaults.joinedMissionIds,
      formSessions: parsed.formSessions ?? [],
      circleState: parsed.circleState ?? defaults.circleState,
      videoAdminRecords: parsed.videoAdminRecords ?? {},
      physiqueBlueprint: parsed.physiqueBlueprint ?? null,
      safetyScreening,
      professionalReviews: mergeProfessionalReviews(parsed.professionalReviews),
      wearableMetrics: Array.isArray(parsed.wearableMetrics) ? parsed.wearableMetrics : [],
      exerciseMastery:
        parsed.exerciseMastery && typeof parsed.exerciseMastery === 'object'
          ? parsed.exerciseMastery
          : {},
    };
  } catch {
    return buildInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetAppState(): AppState {
  const fresh = buildInitialState();
  saveAppState(fresh);
  return fresh;
}
