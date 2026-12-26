import { mergeWearableMetrics } from '@/lib/health-connect';
import { normalizeSafetyScreening } from '@/lib/safety-screening';
import {
  buildDefaultProfile,
  enforceNutritionLogSafety,
  getLocalDateKey,
  type AppState,
  type CirclePost,
  type DailyHabitsRecord,
  type FormAnalysisRecord,
  type PersonalRecord,
  type ProgressPhoto,
} from '@/lib/storage';
import type { ExerciseMasteryRecord } from '@/lib/exercise-mastery';
import type {
  CoachMemory,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';

export const WORKSPACE_BACKUP_SCHEMA_VERSION = 'transform_ai_backup_v25';

export interface WorkspaceBackupPayload {
  schemaVersion: string;
  exportedAt: string;
  appBrand: 'TRANSFORM: BEYOND THE BODY';
  data: {
    profile: Profile;
    workoutLogs: WorkoutLog[];
    savedWorkoutPlans: Workout[];
    recoveryCheckins: RecoveryCheckin[];
    nutritionLogsByDate: Record<string, NutritionLog>;
    habitsByDate: Record<string, DailyHabitsRecord>;
    memories: CoachMemory[];
    progressEntries: ProgressEntry[];
    personalRecords: PersonalRecord[];
    formSessions: FormAnalysisRecord[];
    wearableMetrics: AppState['wearableMetrics'];
    exerciseMastery: Record<string, ExerciseMasteryRecord>;
    joinedMissionIds: string[];
    physiqueBlueprint: AppState['physiqueBlueprint'];
    safetyScreening: AppState['safetyScreening'];
    progressPhotosCount: number;
    circlePosts?: CirclePost[];
  };
}

export interface BackupRestoreResult {
  nextState: AppState;
  summary: {
    workoutLogsCount: number;
    personalRecordsCount: number;
    progressEntriesCount: number;
    wearableDaysCount: number;
    masteredRecordsCount: number;
    nutritionDaysCount: number;
  };
}

export function buildWorkspaceBackupJson(
  state: AppState,
  savedWorkoutPlans: Workout[] = [],
): { filename: string; json: string; recordCount: number } {
  const mergedPlans =
    savedWorkoutPlans.length > 0 ? savedWorkoutPlans : state.savedWorkoutPlans ?? [];
  const payload: WorkspaceBackupPayload = {
    schemaVersion: WORKSPACE_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appBrand: 'TRANSFORM: BEYOND THE BODY',
    data: {
      profile: state.profile,
      workoutLogs: state.workoutLogs ?? [],
      savedWorkoutPlans: mergedPlans,
      recoveryCheckins: state.recoveryCheckins ?? [],
      nutritionLogsByDate: state.nutritionLogsByDate ?? {},
      habitsByDate: state.habitsByDate ?? {},
      memories: state.memories ?? [],
      progressEntries: state.progressEntries ?? [],
      personalRecords: state.personalRecords ?? [],
      formSessions: state.formSessions ?? [],
      wearableMetrics: state.wearableMetrics ?? [],
      exerciseMastery: state.exerciseMastery ?? {},
      joinedMissionIds: state.joinedMissionIds ?? [],
      physiqueBlueprint: state.physiqueBlueprint ?? null,
      safetyScreening: state.safetyScreening,
      progressPhotosCount: state.progressPhotos?.length ?? 0,
      circlePosts: state.circleState?.posts ?? [],
    },
  };

  const totalCount =
    payload.data.workoutLogs.length +
    payload.data.personalRecords.length +
    payload.data.progressEntries.length +
    Object.keys(payload.data.nutritionLogsByDate).length +
    (payload.data.wearableMetrics?.length ?? 0);

  return {
    filename: `transform-ai-backup-${getLocalDateKey()}.json`,
    json: JSON.stringify(payload, null, 2),
    recordCount: totalCount,
  };
}

export function parseAndValidateWorkspaceBackup(
  rawJson: string,
  currentState: AppState,
): BackupRestoreResult {
  const trimmed = rawJson.trim();
  if (!trimmed || trimmed.length > 8_000_000) {
    throw new Error('Backup file is empty or exceeds the 8 MB safety limit.');
  }

  let parsed: Partial<WorkspaceBackupPayload>;
  try {
    parsed = JSON.parse(trimmed) as Partial<WorkspaceBackupPayload>;
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (
    !parsed ||
    parsed.schemaVersion !== WORKSPACE_BACKUP_SCHEMA_VERSION ||
    !parsed.data ||
    typeof parsed.data !== 'object'
  ) {
    throw new Error(
      'Unrecognized backup format. Please select a valid TRANSFORM AI JSON workspace backup.',
    );
  }

  const d = parsed.data;
  const fallbackProfile = currentState.profile ?? buildDefaultProfile();
  const safeProfile: Profile =
    d.profile && typeof d.profile === 'object'
      ? {
          ...fallbackProfile,
          ...d.profile,
          id: fallbackProfile.id,
          name:
            typeof d.profile.name === 'string'
              ? d.profile.name.slice(0, 80)
              : fallbackProfile.name,
          training_days_per_week: Math.max(
            1,
            Math.min(7, Number(d.profile.training_days_per_week ?? fallbackProfile.training_days_per_week ?? 4)),
          ),
          workout_duration_min: Math.max(
            5,
            Math.min(180, Number(d.profile.workout_duration_min ?? fallbackProfile.workout_duration_min ?? 40)),
          ),
          updated_at: new Date().toISOString(),
        }
      : fallbackProfile;

  const dedupeById = <T extends { id: string }>(existing: T[], incoming: unknown): T[] => {
    const arr = Array.isArray(incoming) ? (incoming as T[]) : [];
    const byId = new Map<string, T>();
    for (const item of existing) {
      if (item?.id) byId.set(item.id, item);
    }
    for (const item of arr.slice(0, 500)) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        byId.set(item.id, item);
      }
    }
    return Array.from(byId.values());
  };

  const workoutLogs = dedupeById<WorkoutLog>(currentState.workoutLogs, d.workoutLogs).sort((a, b) =>
    b.completed_at.localeCompare(a.completed_at),
  );
  const recoveryCheckins = dedupeById<RecoveryCheckin>(
    currentState.recoveryCheckins,
    d.recoveryCheckins,
  ).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const progressEntries = dedupeById<ProgressEntry>(
    currentState.progressEntries,
    d.progressEntries,
  ).sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const personalRecords = dedupeById<PersonalRecord>(
    currentState.personalRecords,
    d.personalRecords,
  ).sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
  const formSessions = dedupeById<FormAnalysisRecord>(
    currentState.formSessions,
    d.formSessions,
  );
  const savedWorkoutPlans = dedupeById<Workout>(
    currentState.savedWorkoutPlans ?? [],
    d.savedWorkoutPlans,
  );

  const wearableMetrics = mergeWearableMetrics(
    currentState.wearableMetrics ?? [],
    Array.isArray(d.wearableMetrics) ? d.wearableMetrics.slice(0, 365) : [],
  );

  const nutritionLogsByDate: Record<string, NutritionLog> = {
    ...currentState.nutritionLogsByDate,
  };
  if (d.nutritionLogsByDate && typeof d.nutritionLogsByDate === 'object') {
    for (const [k, v] of Object.entries(d.nutritionLogsByDate)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object' && Array.isArray(v.meals)) {
        nutritionLogsByDate[k] = { ...v, log_date: k, user_id: safeProfile.id };
      }
    }
  }

  const habitsByDate: Record<string, DailyHabitsRecord> = { ...currentState.habitsByDate };
  if (d.habitsByDate && typeof d.habitsByDate === 'object') {
    for (const [k, v] of Object.entries(d.habitsByDate)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object') {
        habitsByDate[k] = {
          meditationDone: Boolean(v.meditationDone),
          meditationMinutes: Math.max(0, Math.min(240, Number(v.meditationMinutes ?? 10))),
          mobilityDone: Boolean(v.mobilityDone),
          stepsCount: Math.max(0, Math.min(200000, Number(v.stepsCount ?? 0))),
        };
      }
    }
  }

  const memoryMap = new Map<string, CoachMemory>();
  for (const m of currentState.memories) {
    memoryMap.set(m.memory_key, m);
  }
  if (Array.isArray(d.memories)) {
    for (const m of d.memories.slice(0, 60)) {
      if (m && typeof m.memory_key === 'string') {
        memoryMap.set(m.memory_key, { ...m, user_id: safeProfile.id });
      }
    }
  }

  const exerciseMastery: Record<string, ExerciseMasteryRecord> = {
    ...(currentState.exerciseMastery ?? {}),
  };
  if (d.exerciseMastery && typeof d.exerciseMastery === 'object') {
    for (const [k, v] of Object.entries(d.exerciseMastery)) {
      if (v && typeof v === 'object' && typeof v.exerciseName === 'string') {
        const prev = exerciseMastery[k];
        exerciseMastery[k] = {
          exerciseKey: k.slice(0, 80),
          exerciseName: v.exerciseName.slice(0, 100),
          cuesViewed: Boolean(prev?.cuesViewed || v.cuesViewed),
          slowMoUsed: Boolean(prev?.slowMoUsed || v.slowMoUsed),
          mistakeCompared: Boolean(prev?.mistakeCompared || v.mistakeCompared),
          voiceUsed: Boolean(prev?.voiceUsed || v.voiceUsed),
          updatedAt: v.updatedAt || new Date().toISOString(),
        };
      }
    }
  }

  const safetyScreening = normalizeSafetyScreening(
    d.safetyScreening ?? currentState.safetyScreening,
    safeProfile.food_preferences ?? [],
  );

  const today = getLocalDateKey();
  if (nutritionLogsByDate[today]) {
    nutritionLogsByDate[today] = enforceNutritionLogSafety(
      nutritionLogsByDate[today],
      safeProfile,
      safetyScreening,
    );
  }

  const nextState: AppState = {
    ...currentState,
    profile: safeProfile,
    workoutLogs,
    savedWorkoutPlans,
    recoveryCheckins,
    nutritionLogsByDate,
    habitsByDate,
    memories: Array.from(memoryMap.values()),
    progressEntries,
    personalRecords,
    formSessions,
    wearableMetrics,
    exerciseMastery,
    joinedMissionIds: Array.isArray(d.joinedMissionIds)
      ? Array.from(new Set([...currentState.joinedMissionIds, ...d.joinedMissionIds.map(String)]))
      : currentState.joinedMissionIds,
    physiqueBlueprint: d.physiqueBlueprint ?? currentState.physiqueBlueprint ?? null,
    safetyScreening,
  };

  return {
    nextState,
    summary: {
      workoutLogsCount: workoutLogs.length,
      personalRecordsCount: personalRecords.length,
      progressEntriesCount: progressEntries.length,
      wearableDaysCount: wearableMetrics.length,
      masteredRecordsCount: Object.keys(exerciseMastery).length,
      nutritionDaysCount: Object.keys(nutritionLogsByDate).length,
    },
  };
}
