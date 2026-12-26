import { findExerciseSpec } from '@/lib/exercise-database';
import {
  summarizeLibraryMastery,
  type ExerciseMasteryRecord,
} from '@/lib/exercise-mastery';
import { build30DayRestingHrSeries, type WearableMetric } from '@/lib/health-connect';
import { completedMacros } from '@/lib/nutrition-data';
import { resolveGoalProgrammingSpec } from '@/lib/goal-programming';
import type { FormAnalysisRecord, PersonalRecord } from '@/lib/storage';
import { computeRecoveryScore } from '@/lib/workout-utils';
import type {
  CoachMemory,
  Exercise,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  WorkoutLog,
} from '@/types/database';
import type { SafetyScreeningEvaluation, SafetyScreeningProfile } from '@/types/safety';

export type CoachTonePreference =
  | 'tactical_direct'
  | 'analytical_science'
  | 'steady_supportive';

export interface MuscleReadinessStatus {
  muscleGroup: string;
  status: 'ready' | 'recovering_48h' | 'deep_recovery_24h';
  hoursSinceLastTrained: number | null;
  label: string;
}

export interface ScheduleRebalanceRecommendation {
  targetDaysPerWeek: number;
  completedDaysLast7d: number;
  missedWorkouts7d: number;
  hasMissedGap: boolean;
  daysSinceLastSession: number | null;
  strategyTitle: string;
  strategyNote: string;
}

export interface WearableRecoverySignal {
  hasSyncedHr: boolean;
  latestRestingHrBpm: number | null;
  baseline30dBpm: number | null;
  deltaFromBaselineBpm: number | null;
  latestSteps: number | null;
  hrPenaltyApplied: number;
  statusLabel: string;
}

export interface TransformationDnaProfile {
  compositeScore: number;
  adaptivePhase:
    | 'Clinical Safety Hold'
    | 'Recovery Rebuild'
    | 'Momentum Re-Entry'
    | 'Structured Consolidation'
    | 'Progressive Overload';
  trainingConsistencyPct7d: number;
  recoveryReadinessScore: number;
  nutritionAdherencePct7d: number;
  proteinAdherencePctToday: number;
  scheduleRebalance: ScheduleRebalanceRecommendation;
  wearableSignal: WearableRecoverySignal;
  muscleReadiness: MuscleReadinessStatus[];
  fatiguedMuscles: string[];
  readyMuscles: string[];
  masteredExercisesCount: number;
  trainedExercisesCount: number;
  studiedExercisesCount: number;
  totalLibraryExercises: number;
  topStrengthPrs: string[];
  dislikedExercises: string[];
  coachTone: CoachTonePreference;
  verifiedFacts: string[];
  adaptationDirectives: string[];
}

const CORE_MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Quads & Glutes', 'Hamstrings', 'Core'];

function mapMuscleToRecoveryGroup(muscle: string): string | null {
  const m = muscle.toLowerCase();
  if (m.includes('chest') || m.includes('pec')) return 'Chest';
  if (m.includes('back') || m.includes('lat') || m.includes('trap') || m.includes('rhomboid')) return 'Back';
  if (m.includes('shoulder') || m.includes('delt')) return 'Shoulders';
  if (m.includes('quad') || m.includes('glute')) return 'Quads & Glutes';
  if (m.includes('hamstring') || m.includes('calf') || m.includes('posterior')) return 'Hamstrings';
  if (m.includes('core') || m.includes('ab') || m.includes('oblique')) return 'Core';
  return null;
}

export function extractCoachToneFromMemories(memories: CoachMemory[]): CoachTonePreference {
  const raw = memories.find(m => m.memory_key === 'preferred_coach_tone')?.memory_value;
  if (raw === 'tactical_direct' || raw === 'analytical_science' || raw === 'steady_supportive') {
    return raw;
  }
  return 'steady_supportive';
}

export function computeWearableRecoverySignal(
  wearableMetrics: WearableMetric[],
): WearableRecoverySignal {
  const series = build30DayRestingHrSeries(wearableMetrics);
  if (series.latestRestingHr === null) {
    return {
      hasSyncedHr: false,
      latestRestingHrBpm: null,
      baseline30dBpm: null,
      deltaFromBaselineBpm: null,
      latestSteps: series.latestSteps,
      hrPenaltyApplied: 0,
      statusLabel: 'No resting HR synced',
    };
  }

  const delta =
    series.averageRestingHr !== null
      ? Math.round((series.latestRestingHr - series.averageRestingHr) * 10) / 10
      : null;

  let hrPenaltyApplied = 0;
  let statusLabel = 'Steady autonomic baseline';
  if (delta !== null && series.syncedHrDays >= 3) {
    if (delta >= 6) {
      hrPenaltyApplied = 12;
      statusLabel = `Elevated RHR (+${delta} bpm vs 30d avg) — prioritize recovery`;
    } else if (delta >= 3.5) {
      hrPenaltyApplied = 6;
      statusLabel = `Slightly elevated RHR (+${delta} bpm) — moderate intensity`;
    } else if (delta <= -2) {
      statusLabel = `Strong parasympathetic readiness (${delta} bpm vs avg)`;
    }
  }

  return {
    hasSyncedHr: true,
    latestRestingHrBpm: series.latestRestingHr,
    baseline30dBpm: series.averageRestingHr,
    deltaFromBaselineBpm: delta,
    latestSteps: series.latestSteps,
    hrPenaltyApplied,
    statusLabel,
  };
}

export function computeTransformationDna(params: {
  profile: Profile;
  workoutLogs: WorkoutLog[];
  recoveryCheckins: RecoveryCheckin[];
  nutritionLog: NutritionLog;
  nutritionLogsByDate: Record<string, NutritionLog>;
  progressEntries: ProgressEntry[];
  personalRecords: PersonalRecord[];
  memories: CoachMemory[];
  wearableMetrics?: WearableMetric[];
  exerciseMastery?: Record<string, ExerciseMasteryRecord>;
  formSessions?: FormAnalysisRecord[];
  safetyEvaluation?: SafetyScreeningEvaluation;
}): TransformationDnaProfile {
  const {
    profile,
    workoutLogs,
    recoveryCheckins,
    nutritionLog,
    nutritionLogsByDate,
    personalRecords,
    memories,
    wearableMetrics = [],
    exerciseMastery = {},
    formSessions = [],
    safetyEvaluation,
  } = params;

  const nowMs = Date.now();
  const cutoff7d = nowMs - 7 * 86400000;
  const recent7d = workoutLogs.filter(l => new Date(l.completed_at).getTime() >= cutoff7d);
  const completedDayKeys7d = new Set(recent7d.map(l => l.completed_at.slice(0, 10)));
  const targetDaysPerWeek = Math.max(1, Math.min(7, profile.training_days_per_week || 4));
  const completedDaysLast7d = completedDayKeys7d.size;
  const missedWorkouts7d = Math.max(0, targetDaysPerWeek - completedDaysLast7d);

  const lastSessionMs = workoutLogs[0]?.completed_at
    ? new Date(workoutLogs[0].completed_at).getTime()
    : null;
  const daysSinceLastSession =
    lastSessionMs && Number.isFinite(lastSessionMs)
      ? Math.max(0, Math.floor((nowMs - lastSessionMs) / 86400000))
      : null;

  const trainingConsistencyPct7d = Math.min(
    100,
    Math.round((completedDaysLast7d / targetDaysPerWeek) * 100),
  );

  // Missed-workout adaptive rebalancing (never doubles sets or punishes missed days)
  const hasMissedGap = missedWorkouts7d > 0 && (daysSinceLastSession === null || daysSinceLastSession >= 2);
  let strategyTitle = 'On-Schedule Weekly Rhythm';
  let strategyNote = `Tracking ${completedDaysLast7d}/${targetDaysPerWeek} planned training days this week with clean progression.`;

  if (workoutLogs.length === 0) {
    strategyTitle = 'Fresh Weekly Baseline';
    strategyNote = `Complete your first ${profile.training_days_per_week || 4}-day rhythm session today to anchor adaptive progression.`;
  } else if (daysSinceLastSession !== null && daysSinceLastSession >= 5) {
    strategyTitle = 'Low-Friction Re-Entry Active';
    strategyNote = `It has been ${daysSinceLastSession} days since your last session. Restart with crisp 75% RPE compounds—never stack missed sessions.`;
  } else if (hasMissedGap) {
    strategyTitle = 'Smart Schedule Rebalance';
    strategyNote = `${missedWorkouts7d} planned session${missedWorkouts7d === 1 ? '' : 's'} missed this week (${completedDaysLast7d}/${targetDaysPerWeek}). Prioritizing full-body compound coverage today.`;
  }

  const scheduleRebalance: ScheduleRebalanceRecommendation = {
    targetDaysPerWeek,
    completedDaysLast7d,
    missedWorkouts7d,
    hasMissedGap,
    daysSinceLastSession,
    strategyTitle,
    strategyNote,
  };

  // Recovery + Health Connect wearable RHR synthesis
  const latestRecovery = recoveryCheckins[0] ?? null;
  const baseCheckinScore = latestRecovery
    ? latestRecovery.recovery_score || computeRecoveryScore(latestRecovery)
    : 72;
  const wearableSignal = computeWearableRecoverySignal(wearableMetrics);
  const lastFeedback = workoutLogs[0]?.difficulty_feedback ?? null;
  let readinessAdjusted = baseCheckinScore - wearableSignal.hrPenaltyApplied;
  if (lastFeedback === 'very_hard') readinessAdjusted -= 8;
  else if (lastFeedback === 'hard') readinessAdjusted -= 3;
  if (profile.sleep_duration === '<6' || profile.sleep_duration === '5-6') readinessAdjusted -= 6;
  const recoveryReadinessScore = Math.max(15, Math.min(100, Math.round(readinessAdjusted)));

  // Muscle-group recovery timing
  const lastTrainedHoursByMuscle = new Map<string, number>();
  for (const log of workoutLogs) {
    const logMs = new Date(log.completed_at).getTime();
    if (!Number.isFinite(logMs)) continue;
    const hoursAgo = Math.max(0, Math.round((nowMs - logMs) / 3600000));
    if (hoursAgo > 120) continue;
    const items = Array.isArray(log.completed_exercises) ? log.completed_exercises : [];
    for (const rawItem of items) {
      const exName =
        typeof rawItem === 'string'
          ? rawItem
          : String((rawItem as { name?: string })?.name ?? '');
      const spec = findExerciseSpec(exName);
      const muscles =
        spec?.primaryMuscles && spec.primaryMuscles.length > 0
          ? spec.primaryMuscles
          : (() => {
              const lower = exName.toLowerCase();
              const inferred: string[] = [];
              if (lower.includes('bench') || lower.includes('push') || lower.includes('fly') || lower.includes('chest')) {
                inferred.push('Chest');
              }
              if (lower.includes('row') || lower.includes('pull') || lower.includes('lat')) {
                inferred.push('Back');
              }
              if (lower.includes('shoulder') || lower.includes('overhead') || lower.includes('lateral raise')) {
                inferred.push('Shoulders');
              }
              if (lower.includes('squat') || lower.includes('lunge') || lower.includes('leg press')) {
                inferred.push('Quads', 'Glutes');
              }
              if (lower.includes('rdl') || lower.includes('deadlift') || lower.includes('hamstring') || lower.includes('swing')) {
                inferred.push('Hamstrings');
              }
              if (lower.includes('plank') || lower.includes('crunch') || lower.includes('core') || lower.includes('twist')) {
                inferred.push('Core');
              }
              return inferred;
            })();
      for (const m of muscles) {
        const grp = mapMuscleToRecoveryGroup(m);
        if (!grp) continue;
        const prev = lastTrainedHoursByMuscle.get(grp);
        if (prev === undefined || hoursAgo < prev) {
          lastTrainedHoursByMuscle.set(grp, hoursAgo);
        }
      }
    }
  }

  const muscleReadiness: MuscleReadinessStatus[] = CORE_MUSCLE_GROUPS.map(muscleGroup => {
    const hrs = lastTrainedHoursByMuscle.get(muscleGroup) ?? null;
    if (hrs !== null && hrs < 24) {
      return {
        muscleGroup,
        status: 'deep_recovery_24h',
        hoursSinceLastTrained: hrs,
        label: `Deep Recovery (${hrs}h ago)`,
      };
    }
    if (hrs !== null && hrs < 48) {
      return {
        muscleGroup,
        status: 'recovering_48h',
        hoursSinceLastTrained: hrs,
        label: `Recovering (${hrs}h ago)`,
      };
    }
    return {
      muscleGroup,
      status: 'ready',
      hoursSinceLastTrained: hrs,
      label: hrs !== null ? `Ready (${hrs}h ago)` : 'Fresh / Ready',
    };
  });

  const fatiguedMuscles = muscleReadiness
    .filter(m => m.status !== 'ready')
    .map(m => m.muscleGroup);
  const readyMuscles = muscleReadiness
    .filter(m => m.status === 'ready')
    .map(m => m.muscleGroup);

  // 7-day nutrition adherence
  const recentMealLogs = Object.entries(nutritionLogsByDate).filter(([dateKey]) => {
    const ts = new Date(`${dateKey}T12:00:00`).getTime();
    return Number.isFinite(ts) && ts >= cutoff7d;
  });
  const activeNutritionDays = recentMealLogs.filter(([, log]) =>
    log?.meals?.some(m => m.completed),
  ).length;
  const nutritionAdherencePct7d = Math.min(100, Math.round((activeNutritionDays / 7) * 100));

  const todayConsumed = completedMacros(nutritionLog.meals);
  const proteinAdherencePctToday =
    nutritionLog.protein_target_g > 0
      ? Math.min(150, Math.round((todayConsumed.protein_g / nutritionLog.protein_target_g) * 100))
      : 0;

  // Exercise mastery summary
  const masterySummary = summarizeLibraryMastery(
    exerciseMastery,
    workoutLogs,
    personalRecords,
    formSessions,
  );

  // Adaptive phase decision
  let adaptivePhase: TransformationDnaProfile['adaptivePhase'] = 'Structured Consolidation';
  if (safetyEvaluation?.blocksUnrestrictedTraining) {
    adaptivePhase = 'Clinical Safety Hold';
  } else if (recoveryReadinessScore < 54 || lastFeedback === 'very_hard') {
    adaptivePhase = 'Recovery Rebuild';
  } else if (daysSinceLastSession !== null && daysSinceLastSession >= 5) {
    adaptivePhase = 'Momentum Re-Entry';
  } else if (recoveryReadinessScore >= 76 && trainingConsistencyPct7d >= 75) {
    adaptivePhase = 'Progressive Overload';
  }

  // Weighted composite DNA score (purely derived from genuine measurements)
  const masteryFactor = Math.min(100, Math.round((masterySummary.studiedOrAboveCount / 12) * 100));
  const compositeScore = Math.max(
    10,
    Math.min(
      100,
      Math.round(
        trainingConsistencyPct7d * 0.34 +
          recoveryReadinessScore * 0.28 +
          Math.max(nutritionAdherencePct7d, Math.min(100, proteinAdherencePctToday)) * 0.24 +
          masteryFactor * 0.14,
      ),
    ),
  );

  const dislikedExercises =
    (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined) ??
    [];
  const coachTone = extractCoachToneFromMemories(memories);

  const topStrengthPrs = personalRecords
    .slice(0, 4)
    .map(pr => `${pr.exerciseName} ${pr.weightKg}kg × ${pr.reps}`);

  const verifiedFacts: string[] = [
    `${completedDaysLast7d}/${targetDaysPerWeek} planned workouts logged in last 7 days (${trainingConsistencyPct7d}%).`,
    `Readiness Index: ${recoveryReadinessScore}%${
      wearableSignal.hasSyncedHr
        ? ` (Resting HR ${wearableSignal.latestRestingHrBpm} bpm)`
        : ' (manual check-in baseline)'
    }.`,
    `Today Protein: ${Math.round(todayConsumed.protein_g)}g / ${nutritionLog.protein_target_g}g (${proteinAdherencePctToday}%).`,
    `Movement Mastery: ${masterySummary.masteredCount} mastered · ${masterySummary.trainedCount} trained across ${masterySummary.totalExercises} exercises.`,
  ];

  const adaptationDirectives: string[] = [
    scheduleRebalance.strategyNote,
    wearableSignal.hrPenaltyApplied > 0
      ? wearableSignal.statusLabel
      : recoveryReadinessScore >= 76
      ? 'High readiness supports top-set progressive overload.'
      : 'Maintain controlled 2–3s eccentric reps and leave 2 reps in reserve.',
    proteinAdherencePctToday < 60
      ? `Add ${Math.max(20, Math.round(nutritionLog.protein_target_g - todayConsumed.protein_g))}g lean protein across remaining meals.`
      : 'Protein intake pacing cleanly toward daily target.',
  ];

  return {
    compositeScore,
    adaptivePhase,
    trainingConsistencyPct7d,
    recoveryReadinessScore,
    nutritionAdherencePct7d,
    proteinAdherencePctToday,
    scheduleRebalance,
    wearableSignal,
    muscleReadiness,
    fatiguedMuscles,
    readyMuscles,
    masteredExercisesCount: masterySummary.masteredCount,
    trainedExercisesCount: masterySummary.trainedCount,
    studiedExercisesCount: masterySummary.studiedOrAboveCount,
    totalLibraryExercises: masterySummary.totalExercises,
    topStrengthPrs,
    dislikedExercises,
    coachTone,
    verifiedFacts,
    adaptationDirectives,
  };
}

export function getExerciseSelectionRationale(
  exercise: Exercise,
  profile: Profile,
  dna: TransformationDnaProfile | null,
  safetyScreening?: SafetyScreeningProfile | null,
): string {
  const spec = findExerciseSpec(exercise.name);
  const goalSpec = resolveGoalProgrammingSpec(profile.goal, profile.age ?? 28);
  const primary = spec?.primaryMuscles?.[0] ?? exercise.muscle_groups?.[0] ?? 'target muscles';
  const equip = spec?.requiredEquipment ?? exercise.equipment ?? 'bodyweight';

  if (safetyScreening?.severeJointPain || (profile.age ?? 28) >= 60) {
    return `Selected for joint-friendly ${primary} stimulus using ${equip} with controlled range of motion.`;
  }

  const muscleGroup = mapMuscleToRecoveryGroup(primary);
  if (muscleGroup && dna?.fatiguedMuscles.includes(muscleGroup)) {
    return `${muscleGroup} trained recently — perform controlled ${exercise.sets} sets at RPE 7 while prioritizing form.`;
  }

  if (dna?.scheduleRebalance.hasMissedGap) {
    return `High-efficiency ${primary} movement chosen to maximize weekly ${goalSpec.label.toLowerCase()} coverage after missed days.`;
  }

  return `Matched to ${profile.fitness_level} ${goalSpec.label.toLowerCase()} using ${equip} (${primary} primary focus).`;
}
