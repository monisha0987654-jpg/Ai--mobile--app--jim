import { EXERCISE_DATABASE, findExerciseSpec } from '@/lib/exercise-database';
import type { FormAnalysisRecord, PersonalRecord } from '@/lib/storage';
import type { WorkoutLog } from '@/types/database';

export type ExerciseStudySignal =
  | 'cues'
  | 'slow_mo'
  | 'mistake_preview'
  | 'voice_coach'
  | 'anatomy';

export interface ExerciseMasteryRecord {
  exerciseKey: string;
  exerciseName: string;
  cuesViewed: boolean;
  slowMoUsed: boolean;
  mistakeCompared: boolean;
  voiceUsed: boolean;
  updatedAt: string;
}

export type ExerciseMasteryTier = 0 | 1 | 2 | 3 | 4;

export interface ExerciseMasteryEvaluation {
  exerciseKey: string;
  exerciseName: string;
  tier: ExerciseMasteryTier;
  tierLabel:
    | 'Unexplored'
    | 'Form Studied'
    | 'Mechanics Verified'
    | 'Session Trained'
    | 'Mastered';
  progressPct: number;
  sessionsTrained: number;
  hasPrLogged: boolean;
  formVerified: boolean;
  nextStepHint: string;
}

export function normalizeExerciseKey(exerciseName: string): string {
  const canonical = findExerciseSpec(exerciseName)?.name ?? exerciseName;
  return canonical
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

export function applyExerciseStudySignal(
  prevMap: Record<string, ExerciseMasteryRecord>,
  exerciseName: string,
  signal: ExerciseStudySignal,
): { nextMap: Record<string, ExerciseMasteryRecord>; updatedRecord: ExerciseMasteryRecord } {
  const canonicalName = findExerciseSpec(exerciseName)?.name ?? exerciseName.trim();
  const key = normalizeExerciseKey(canonicalName);
  const existing = prevMap[key] ?? {
    exerciseKey: key,
    exerciseName: canonicalName,
    cuesViewed: false,
    slowMoUsed: false,
    mistakeCompared: false,
    voiceUsed: false,
    updatedAt: new Date().toISOString(),
  };

  const updatedRecord: ExerciseMasteryRecord = {
    ...existing,
    exerciseName: canonicalName,
    cuesViewed: existing.cuesViewed || signal === 'cues' || signal === 'anatomy',
    slowMoUsed: existing.slowMoUsed || signal === 'slow_mo',
    mistakeCompared: existing.mistakeCompared || signal === 'mistake_preview',
    voiceUsed: existing.voiceUsed || signal === 'voice_coach',
    updatedAt: new Date().toISOString(),
  };

  return {
    nextMap: {
      ...prevMap,
      [key]: updatedRecord,
    },
    updatedRecord,
  };
}

export function evaluateExerciseMastery(
  exerciseName: string,
  masteryMap: Record<string, ExerciseMasteryRecord>,
  workoutLogs: WorkoutLog[],
  personalRecords: PersonalRecord[],
  formSessions: FormAnalysisRecord[] = [],
): ExerciseMasteryEvaluation {
  const canonicalName = findExerciseSpec(exerciseName)?.name ?? exerciseName;
  const key = normalizeExerciseKey(canonicalName);
  const rec = masteryMap[key];
  const lower = canonicalName.toLowerCase();

  let sessionsTrained = 0;
  for (const log of workoutLogs) {
    const completed = Array.isArray(log.completed_exercises) ? log.completed_exercises : [];
    const hit = completed.some(item => {
      const label = typeof item === 'string' ? item : String((item as { name?: string })?.name ?? '');
      const itemNorm = normalizeExerciseKey(label);
      return itemNorm === key || label.toLowerCase().includes(lower);
    });
    if (hit) sessionsTrained += 1;
  }

  const hasPrLogged = personalRecords.some(pr => {
    const prNorm = normalizeExerciseKey(pr.exerciseName);
    return prNorm === key || pr.exerciseName.toLowerCase().includes(lower);
  });

  const hasFormScan = formSessions.some(fs => {
    const fsNorm = normalizeExerciseKey(fs.exerciseName);
    return (fsNorm === key || fs.exerciseName.toLowerCase().includes(lower)) && fs.postureScore >= 65;
  });

  const cuesStudied = Boolean(rec?.cuesViewed);
  const mechanicsChecked = Boolean(rec?.slowMoUsed || rec?.mistakeCompared || rec?.voiceUsed || hasFormScan);
  const formVerified = Boolean(mechanicsChecked && (rec?.mistakeCompared || rec?.slowMoUsed || hasFormScan));

  let tier: ExerciseMasteryTier = 0;
  if (
    sessionsTrained >= 3 ||
    (sessionsTrained >= 1 && hasPrLogged) ||
    (sessionsTrained >= 2 && formVerified && cuesStudied)
  ) {
    tier = 4;
  } else if (sessionsTrained >= 1) {
    tier = 3;
  } else if (mechanicsChecked) {
    tier = 2;
  } else if (cuesStudied) {
    tier = 1;
  }

  const tierLabelMap: Record<ExerciseMasteryTier, ExerciseMasteryEvaluation['tierLabel']> = {
    0: 'Unexplored',
    1: 'Form Studied',
    2: 'Mechanics Verified',
    3: 'Session Trained',
    4: 'Mastered',
  };

  const progressPctMap: Record<ExerciseMasteryTier, number> = {
    0: 0,
    1: 25,
    2: 55,
    3: 80,
    4: 100,
  };

  const nextStepHint =
    tier === 0
      ? 'Inspect posture cues or 3D anatomy'
      : tier === 1
      ? 'Verify Slow-Mo or Mistake Preview in 3D'
      : tier === 2
      ? 'Complete 1 guided session with this movement'
      : tier === 3
      ? 'Log a strength PR or 2 more clean sessions to master'
      : 'Movement mastered — maintain progressive overload';

  return {
    exerciseKey: key,
    exerciseName: canonicalName,
    tier,
    tierLabel: tierLabelMap[tier],
    progressPct: progressPctMap[tier],
    sessionsTrained,
    hasPrLogged,
    formVerified,
    nextStepHint,
  };
}

export function summarizeLibraryMastery(
  masteryMap: Record<string, ExerciseMasteryRecord>,
  workoutLogs: WorkoutLog[],
  personalRecords: PersonalRecord[],
  formSessions: FormAnalysisRecord[] = [],
): {
  totalExercises: number;
  studiedOrAboveCount: number;
  trainedCount: number;
  masteredCount: number;
  masteryPct: number;
  evaluationsByKey: Record<string, ExerciseMasteryEvaluation>;
} {
  const evaluationsByKey: Record<string, ExerciseMasteryEvaluation> = {};
  let studiedOrAboveCount = 0;
  let trainedCount = 0;
  let masteredCount = 0;

  for (const spec of EXERCISE_DATABASE) {
    const evalItem = evaluateExerciseMastery(
      spec.name,
      masteryMap,
      workoutLogs,
      personalRecords,
      formSessions,
    );
    evaluationsByKey[evalItem.exerciseKey] = evalItem;
    if (evalItem.tier >= 1) studiedOrAboveCount += 1;
    if (evalItem.tier >= 3) trainedCount += 1;
    if (evalItem.tier === 4) masteredCount += 1;
  }

  const totalExercises = EXERCISE_DATABASE.length;
  const masteryPct =
    totalExercises > 0 ? Math.round((masteredCount / totalExercises) * 100) : 0;

  return {
    totalExercises,
    studiedOrAboveCount,
    trainedCount,
    masteredCount,
    masteryPct,
    evaluationsByKey,
  };
}
