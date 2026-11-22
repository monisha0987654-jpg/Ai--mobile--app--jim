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
  computeCalorieTarget,
  computeProteinTarget,
  computeWaterTarget,
  getMealsForDay,
  sumMacros,
} from '@/lib/nutrition-data';
import type { ExerciseVideoAdminRecord } from '@/lib/exercise-database';

const STORAGE_KEY = 'transform_ai_state_v2';
const USER_ID = 'local-athlete';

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

export interface AppState {
  profile: Profile;
  recoveryCheckins: RecoveryCheckin[];
  workoutLogs: WorkoutLog[];
  nutritionLogsByDate: Record<string, NutritionLog>;
  memories: CoachMemory[];
  progressEntries: ProgressEntry[];
  dailyUsage: DailyUsage;
  joinedMissionIds: string[];
  formSessions: FormAnalysisRecord[];
  circleState: FitnessCircleState;
  corporateConsentOptIn: boolean;
  videoAdminRecords: Record<string, ExerciseVideoAdminRecord>;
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

export function createNutritionLogForDate(profile: Profile, dateKey: string): NutritionLog {
  const now = new Date().toISOString();
  const dayIdx = getDayIndex();
  const meals = getMealsForDay(
    profile.dietary_preference ?? 'balanced',
    profile.food_preferences ?? [],
    dayIdx,
  );
  const weight = profile.weight_kg ?? 75;
  const height = profile.height_cm ?? 175;
  const age = profile.age ?? 28;

  const proteinTarget = computeProteinTarget(weight, profile.goal);
  const waterTarget = computeWaterTarget(weight);
  const calorieTarget = computeCalorieTarget(
    weight,
    height,
    age,
    profile.sex,
    profile.goal,
    profile.daily_activity,
  );

  return {
    id: `nut-${dateKey}`,
    user_id: USER_ID,
    log_date: dateKey,
    meals,
    protein_target_g: proteinTarget,
    protein_consumed_g: 0,
    water_target_ml: waterTarget,
    water_consumed_ml: 750,
    calories_target: calorieTarget,
    calories_consumed: 0,
    created_at: now,
    updated_at: now,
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
      [today]: createNutritionLogForDate(profile, today),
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
    dailyUsage: {
      date: today,
      coach_messages_sent: 0,
    },
    joinedMissionIds: ['mission-consistency-7'],
    formSessions: [],
    circleState: buildDefaultCircleState(),
    corporateConsentOptIn: false,
    videoAdminRecords: {},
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
    const nutritionLogsByDate = parsed.nutritionLogsByDate ?? {};
    if (!nutritionLogsByDate[today]) {
      nutritionLogsByDate[today] = createNutritionLogForDate(profile, today);
    }
    const dailyUsage =
      !parsed.dailyUsage || parsed.dailyUsage.date !== today
        ? { date: today, coach_messages_sent: 0 }
        : parsed.dailyUsage;

    return {
      profile,
      recoveryCheckins: parsed.recoveryCheckins ?? defaults.recoveryCheckins,
      workoutLogs: parsed.workoutLogs ?? defaults.workoutLogs,
      nutritionLogsByDate,
      memories: parsed.memories ?? defaults.memories,
      progressEntries: parsed.progressEntries ?? defaults.progressEntries,
      dailyUsage,
      joinedMissionIds: parsed.joinedMissionIds ?? defaults.joinedMissionIds,
      formSessions: parsed.formSessions ?? [],
      circleState: parsed.circleState ?? defaults.circleState,
      corporateConsentOptIn: Boolean(parsed.corporateConsentOptIn),
      videoAdminRecords: parsed.videoAdminRecords ?? {},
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
