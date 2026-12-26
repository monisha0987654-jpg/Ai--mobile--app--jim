import type { Exercise, FitnessLevel, Profile, RecoveryCheckin, Workout, WorkoutLog } from '@/types/database';
import { EXERCISE_BY_NAME, EXERCISE_DATABASE, type ExerciseSpec } from '@/lib/exercise-database';
import type {
  AnatomicalMuscleId,
  InjuryFlagKey,
  PhysiqueDaySplit,
  PhysiqueExerciseBlueprint,
} from '@/types/physique';
import type {
  ContinuousValidationReport,
  PlanValidationIssue,
  SafetyScreeningProfile,
} from '@/types/safety';
import {
  detectRecentlyTrainedMuscles,
  estimatePriorWeekTotalSets,
  getWeeklySetBounds,
  inferAnatomicalMusclesFromNames,
  resolveGoalProgrammingSpec,
} from '@/lib/goal-programming';
import { evaluateSafetyScreening, normalizeSafetyScreening } from '@/lib/safety-screening';
import { parseRestSeconds, computeRecoveryScore } from '@/lib/workout-utils';

const HIGH_IMPACT_NAMES = new Set([
  'Jump Squats',
  'Burpees',
  'Jumping Jacks',
  'High Knees',
  'Mountain Climbers',
  'Dumbbell Thrusters',
]);

const HIGH_AXIAL_BACK_NAMES = new Set([
  'Barbell Squat',
  'Bent-Over Barbell Row',
  'Romanian Deadlift',
  'Kettlebell Swing',
  'Bulgarian Split Squats',
]);

const OVERHEAD_SHOULDER_NAMES = new Set([
  'Overhead Press',
  'Seated Dumbbell Press',
  'Pike Push-Ups',
  'Decline Push-Ups',
  'Tricep Dips',
  'Pull-Up or Inverted Rows',
  'Dumbbell Thrusters',
]);

const KNEE_SHEAR_NAMES = new Set([
  'Jump Squats',
  'Walking Lunges',
  'Bulgarian Split Squats',
  'Barbell Squat',
  'Burpees',
]);

const WRIST_FLOOR_NAMES = new Set([
  'Push-Ups',
  'Decline Push-Ups',
  'Pike Push-Ups',
  'Plank Hold',
  'Plank to Push-Up',
  'Renegade Rows',
  'Mountain Climbers',
  'Burpees',
]);

export function getJointSafeReplacementName(
  specName: string,
  category: string,
  availableEquipment: string[],
  injuries: InjuryFlagKey[],
  age: number,
  level: FitnessLevel,
): string {
  const eq = new Set(['bodyweight', ...availableEquipment.map(e => e.toLowerCase())]);
  const isHomeNoBar = !eq.has('barbell');
  const forbidImpact = age >= 60 || injuries.includes('high_impact_restricted') || injuries.includes('knee_sensitivity');

  const isCandidateSafe = (c: ExerciseSpec): boolean => {
    if (c.name === specName) return false;
    if (forbidImpact && HIGH_IMPACT_NAMES.has(c.name)) return false;
    if (level === 'beginner' && c.difficulty === 'Advanced') return false;
    if (injuries.includes('lower_back_strain') && HIGH_AXIAL_BACK_NAMES.has(c.name)) return false;
    if (injuries.includes('shoulder_impingement') && OVERHEAD_SHOULDER_NAMES.has(c.name)) return false;
    if (injuries.includes('knee_sensitivity') && KNEE_SHEAR_NAMES.has(c.name)) return false;
    if (injuries.includes('wrist_strain') && WRIST_FLOOR_NAMES.has(c.name)) return false;
    if (c.equipmentTags.includes('Barbell') && isHomeNoBar) return false;
    if (c.equipmentTags.includes('Pull-Up Bar') && !eq.has('pullup_bar')) return false;
    if (c.equipmentTags.includes('Dumbbell') && !eq.has('dumbbells') && !c.equipmentTags.includes('Bodyweight')) return false;
    return true;
  };

  const preferredByCategory: Record<string, string[]> = {
    lower_body: ['Glute Bridge', 'Bodyweight Squats', 'Reverse Lunges', 'Leg Press Machine', 'Calf Raises'],
    upper_body: ['Resistance Band Pull-Apart', 'Dumbbell Rows', 'Seated Dumbbell Press', 'Dumbbell Bicep Curls', 'Superman Holds'],
    core: ['Dead Bug', 'Plank Hold', 'Cat-Cow Stretch'],
    cardio: ['Bodyweight Squats', 'Glute Bridge', 'Worlds Greatest Stretch', 'Cat-Cow Stretch'],
    mobility: ['Cat-Cow Stretch', 'Hip Flexor Stretch', 'Childs Pose', 'Seated Forward Fold'],
  };

  for (const name of preferredByCategory[category] ?? []) {
    const candidate = EXERCISE_BY_NAME[name];
    if (candidate && isCandidateSafe(candidate)) return candidate.name;
  }

  const anySafe = EXERCISE_DATABASE.find(c => c.category === category && isCandidateSafe(c))
    ?? EXERCISE_DATABASE.find(c => isCandidateSafe(c));
  return anySafe?.name ?? 'Cat-Cow Stretch';
}

function buildClinicallyGatedFallbackWorkout(original: Workout, referralSummary: string): Workout {
  return {
    ...original,
    id: `clinical-hold-${original.id}`,
    name: 'Gentle Breath & Posture Mobility (Medical Clearance Pending)',
    type: 'mobility',
    difficulty: 'beginner',
    duration_min: 12,
    equipment: ['bodyweight'],
    description: `Unrestricted training is paused for your safety. ${referralSummary}`,
    exercises: [
      {
        name: 'Cat-Cow Stretch',
        sets: 2,
        reps: '6–8 slow breaths',
        rest: '30 sec',
        category: 'mobility',
        muscle_groups: ['Spine'],
        difficulty: 'beginner',
        instructions: ['Move only within a comfortable pain-free range. Stop immediately on any symptom.'],
      },
      {
        name: 'Childs Pose',
        sets: 2,
        reps: '30 sec gentle',
        rest: '20 sec',
        category: 'mobility',
        muscle_groups: ['Back', 'Shoulders'],
        difficulty: 'beginner',
        instructions: ['Breathe slowly through the nose; pause if dizzy or uncomfortable.'],
      },
    ],
  };
}

export function validateAndRemediateWorkoutPlan(params: {
  workout: Workout;
  profile: Profile;
  recentLogs?: WorkoutLog[];
  recovery?: RecoveryCheckin | null;
  safetyScreening?: SafetyScreeningProfile | null;
  injuries?: InjuryFlagKey[];
}): {
  workout: Workout;
  report: ContinuousValidationReport;
} {
  const { workout, profile, recentLogs = [], recovery = null, injuries = [] } = params;
  const screening = normalizeSafetyScreening(safetyScreeningOrNull(params.safetyScreening), profile.food_preferences ?? []);
  const safetyEval = evaluateSafetyScreening(screening, profile, injuries);

  const age = profile.age ?? 28;
  const level = (profile.fitness_level || 'intermediate') as FitnessLevel;
  const goalSpec = resolveGoalProgrammingSpec(profile.goal, age);
  const [, maxWeeklySets] = getWeeklySetBounds(goalSpec, level, age);
  const issues: PlanValidationIssue[] = [];
  const remediationsApplied: string[] = [];

  // 1. Clinical Clearance Gate
  if (safetyEval.blocksUnrestrictedTraining) {
    issues.push({
      id: 'safety-clinical-hold',
      severity: 'error',
      domain: 'safety',
      code: 'CLINICAL_CLEARANCE_REQUIRED',
      message: safetyEval.referralSummary,
      autoFixed: true,
      fixApplied:
        'Blocked unrestricted workout intensity and substituted physician-pending gentle breath & posture awareness only.',
    });
    const gatedWorkout = buildClinicallyGatedFallbackWorkout(workout, safetyEval.referralSummary);
    return {
      workout: gatedWorkout,
      report: {
        status: 'blocked_clinical_referral',
        validatedAt: new Date().toISOString(),
        safetyTier: safetyEval.tier,
        goalSpecLabel: goalSpec.label,
        issues,
        remediationsApplied: [issues[0].fixApplied!],
        weeklyMuscleSetEstimates: {},
        recoveryConflictsDetected: 0,
        nutritionStatus: null,
        evidenceRefIds: Array.from(new Set([...safetyEval.evidenceRefIds, ...goalSpec.evidenceRefIds])),
      },
    };
  }

  let nextExercises: Exercise[] = workout.exercises.map(ex => ({ ...ex }));
  const effectiveInjuries: InjuryFlagKey[] = [
    ...injuries,
    ...(age >= 60 ? (['high_impact_restricted'] as InjuryFlagKey[]) : []),
    ...(screening.severeJointPain ? (['knee_sensitivity', 'lower_back_strain'] as InjuryFlagKey[]) : []),
  ];

  // 2. Age, Level & Injury Screening per Exercise
  nextExercises = nextExercises.map((ex, idx) => {
    const spec = EXERCISE_BY_NAME[ex.name];
    const reasons: string[] = [];

    if ((age >= 60 || profile.goal === 'healthy_ageing' || !goalSpec.allowHighImpactPlyometrics) && HIGH_IMPACT_NAMES.has(ex.name)) {
      reasons.push(age >= 60 || profile.goal === 'healthy_ageing' ? 'high-impact movement unsuitable for healthy ageing/60+' : 'plyometric impact conflicts with low-impact/goal guideline');
    }
    if (level === 'beginner' && spec?.difficulty === 'Advanced') {
      reasons.push(`advanced movement (${ex.name}) unsuitable for beginner progression`);
    }
    if (effectiveInjuries.includes('knee_sensitivity') && KNEE_SHEAR_NAMES.has(ex.name)) {
      reasons.push('knee sensitivity restriction');
    }
    if (effectiveInjuries.includes('lower_back_strain') && HIGH_AXIAL_BACK_NAMES.has(ex.name)) {
      reasons.push('lower-back axial load restriction');
    }
    if (effectiveInjuries.includes('shoulder_impingement') && OVERHEAD_SHOULDER_NAMES.has(ex.name)) {
      reasons.push('shoulder overhead restriction');
    }
    if (effectiveInjuries.includes('wrist_strain') && WRIST_FLOOR_NAMES.has(ex.name)) {
      reasons.push('wrist weight-bearing restriction');
    }

    if (reasons.length > 0) {
      const replacement = getJointSafeReplacementName(
        ex.name,
        ex.category || spec?.category || 'lower_body',
        profile.available_equipment ?? [],
        effectiveInjuries,
        age,
        level,
      );
      const repSpec = EXERCISE_BY_NAME[replacement];
      const msg = `Replaced "${ex.name}" (${reasons.join('; ')}) with "${replacement}".`;
      issues.push({
        id: `ex-swap-${idx}`,
        severity: 'warning',
        domain: 'safety',
        code: 'EXERCISE_SCREENED_REPLACED',
        message: `${ex.name}: ${reasons.join('; ')}.`,
        autoFixed: true,
        fixApplied: msg,
      });
      remediationsApplied.push(msg);
      return {
        ...ex,
        name: replacement,
        category: repSpec?.category ?? ex.category,
        muscle_groups: repSpec?.primaryMuscles ?? ex.muscle_groups,
        difficulty: repSpec?.difficulty.toLowerCase() ?? 'beginner',
      };
    }

    return ex;
  });

  // Deduplicate if swaps caused duplicate movement names
  const seenEx = new Set<string>();
  nextExercises = nextExercises.filter(ex => {
    if (seenEx.has(ex.name)) return false;
    seenEx.add(ex.name);
    return true;
  });

  // 3. Recovery & Fatigue Conflict Check (<48h / <72h) & Readiness Contradiction Check
  const recoveryScore = recovery ? recovery.recovery_score || computeRecoveryScore(recovery) : 74;
  const { fatiguedMuscles, lastTrainedHoursAgo } = detectRecentlyTrainedMuscles(
    recentLogs,
    goalSpec.minInterSessionRecoveryHours,
  );
  let recoveryConflictsDetected = 0;

  // Check contradictory high-intensity workout on low recovery
  if (recoveryScore < 50 && (workout.type === 'hiit' || workout.difficulty === 'advanced')) {
    const fixMsg = `Readiness is ${recoveryScore}% (<50%): scaled HIIT/advanced sets down (-1 set, +20s rest) to prevent overtraining.`;
    issues.push({
      id: 'readiness-contradiction',
      severity: 'warning',
      domain: 'recovery',
      code: 'LOW_READINESS_INTENSITY_CONFLICT',
      message: `Session intensity (${workout.type}) contradicts low readiness score (${recoveryScore}%).`,
      autoFixed: true,
      fixApplied: fixMsg,
    });
    remediationsApplied.push(fixMsg);
    nextExercises = nextExercises.map(ex => ({
      ...ex,
      sets: Math.max(2, ex.sets - 1),
      rest: `${Math.min(150, parseRestSeconds(ex.rest) + 20)} sec`,
    }));
  }

  nextExercises = nextExercises.map((ex, idx) => {
    const exMuscles = inferAnatomicalMusclesFromNames([ex.name], ex.muscle_groups ?? []);
    const overlappingFatigued = exMuscles.filter(m => fatiguedMuscles.includes(m));
    if (overlappingFatigued.length > 0 && ex.category !== 'mobility' && ex.sets > 2) {
      recoveryConflictsDetected++;
      const hrs = overlappingFatigued.map(m => `${m} (${lastTrainedHoursAgo[m] ?? 0}h ago)`).join(', ');
      const trimmedSets = Math.max(2, ex.sets - 1);
      const msg = `${ex.name} overlaps recovering muscle (${hrs} < ${goalSpec.minInterSessionRecoveryHours}h window) — reduced to ${trimmedSets} controlled technique sets.`;
      issues.push({
        id: `rec-overlap-${idx}`,
        severity: 'warning',
        domain: 'recovery',
        code: 'INTER_SESSION_RECOVERY_OVERLAP',
        message: `${ex.name} targets ${hrs} inside the ${goalSpec.minInterSessionRecoveryHours}h recovery window.`,
        autoFixed: true,
        fixApplied: msg,
      });
      remediationsApplied.push(msg);
      return {
        ...ex,
        sets: trimmedSets,
        rest: `${Math.max(parseRestSeconds(ex.rest), 75)} sec`,
      };
    }
    return ex;
  });

  // 4. Rest Period Check for Strength / Heavy Compounds
  nextExercises = nextExercises.map((ex, idx) => {
    const restSec = parseRestSeconds(ex.rest);
    if (goalSpec.goalKey === 'strength' && ex.category !== 'mobility' && ex.category !== 'core' && restSec < 90) {
      const targetRest = goalSpec.restCompoundSec;
      const fixMsg = `Increased "${ex.name}" rest from ${restSec}s to ${targetRest}s for Strength ATP-PC recovery.`;
      issues.push({
        id: `rest-strength-${idx}`,
        severity: 'info',
        domain: 'workout',
        code: 'INSUFFICIENT_STRENGTH_REST',
        message: `${ex.name} rest (${restSec}s) too short for high-force strength output.`,
        autoFixed: true,
        fixApplied: fixMsg,
      });
      remediationsApplied.push(fixMsg);
      return { ...ex, rest: `${targetRest} sec` };
    }
    return ex;
  });

  // 5. Weekly Set Volume Ceiling Check per Muscle Group & Progression Spike Guard
  const sessionsPerWeek = Math.max(2, Math.min(6, profile.training_days_per_week || 4));
  const patternMultiplier = sessionsPerWeek <= 3 ? sessionsPerWeek : Math.max(2, sessionsPerWeek * 0.55);
  const maxSessionSetsPerMuscle = Math.max(1, Math.floor(maxWeeklySets / patternMultiplier));

  const computeMuscleSessionSets = (exercisesList: Exercise[]): Partial<Record<AnatomicalMuscleId, number>> => {
    const counts: Partial<Record<AnatomicalMuscleId, number>> = {};
    for (const ex of exercisesList) {
      if (ex.category === 'mobility' || ex.category === 'cardio') continue;
      const ms = inferAnatomicalMusclesFromNames([ex.name], ex.muscle_groups ?? []);
      for (const m of ms) {
        counts[m] = (counts[m] ?? 0) + ex.sets;
      }
    }
    return counts;
  };

  const initialCounts = computeMuscleSessionSets(nextExercises);
  for (const m of Object.keys(initialCounts) as AnatomicalMuscleId[]) {
    const estWeekly = Math.round((initialCounts[m] ?? 0) * patternMultiplier);
    if (estWeekly > maxWeeklySets) {
      let budget = maxSessionSetsPerMuscle;
      const trimmedExercises: Exercise[] = [];
      for (const ex of nextExercises) {
        if (ex.category === 'mobility' || ex.category === 'cardio') {
          trimmedExercises.push(ex);
          continue;
        }
        const ms = inferAnatomicalMusclesFromNames([ex.name], ex.muscle_groups ?? []);
        if (!ms.includes(m)) {
          trimmedExercises.push(ex);
          continue;
        }
        if (budget <= 0) {
          // Replace redundant extra movement with restorative mobility if no set budget left
          continue;
        }
        const cappedSets = Math.min(ex.sets, budget);
        budget -= cappedSets;
        trimmedExercises.push({ ...ex, sets: cappedSets });
      }
      if (trimmedExercises.length > 0) {
        nextExercises = trimmedExercises;
      }
      const msg = `Estimated weekly ${m} volume (${estWeekly} sets/wk) exceeded ${level} ceiling (${maxWeeklySets} sets/wk); capped session distribution to stay within ≤${maxWeeklySets} sets/wk.`;
      issues.push({
        id: `vol-cap-${m}`,
        severity: 'warning',
        domain: 'workout',
        code: 'EXCESSIVE_WEEKLY_VOLUME',
        message: `Estimated weekly ${m} sets (${estWeekly}) exceed evidence ceiling (${maxWeeklySets}/wk).`,
        autoFixed: true,
        fixApplied: msg,
      });
      remediationsApplied.push(msg);
    }
  }

  const finalCounts = computeMuscleSessionSets(nextExercises);
  const weeklyMuscleSetEstimates: Partial<Record<AnatomicalMuscleId, number>> = {};
  (Object.keys(finalCounts) as AnatomicalMuscleId[]).forEach(m => {
    weeklyMuscleSetEstimates[m] = Math.min(maxWeeklySets, Math.round((finalCounts[m] ?? 0) * patternMultiplier));
  });

  // 6. Progression Spike Guard against prior 7d volume (when user has active log history >= 2 sessions)
  const priorWeekSets = estimatePriorWeekTotalSets(recentLogs);
  const plannedSessionSets = nextExercises.reduce((s, ex) => s + ex.sets, 0);
  const projectedWeeklySets = plannedSessionSets * sessionsPerWeek;
  if (priorWeekSets >= 24) {
    const maxSafeNextWeek = Math.round(priorWeekSets * (1 + goalSpec.maxWeeklyVolumeJumpPct / 100));
    if (projectedWeeklySets > maxSafeNextWeek * 1.15) {
      const fixMsg = `Projected weekly load (${projectedWeeklySets} sets) jumped >${goalSpec.maxWeeklyVolumeJumpPct}% over last week (${priorWeekSets} sets); trimmed accessory sets to protect connective tissues.`;
      issues.push({
        id: 'progression-spike',
        severity: 'warning',
        domain: 'workout',
        code: 'UNSAFE_VOLUME_SPIKE',
        message: `Weekly set volume jump from ${priorWeekSets} to ${projectedWeeklySets} sets exceeds safe ${goalSpec.maxWeeklyVolumeJumpPct}% progression ceiling.`,
        autoFixed: true,
        fixApplied: fixMsg,
      });
      remediationsApplied.push(fixMsg);
      nextExercises = nextExercises.map((ex, i) => ({
        ...ex,
        sets: i >= 2 ? Math.max(2, ex.sets - 1) : ex.sets,
      }));
    }
  }

  return {
    workout: {
      ...workout,
      exercises: nextExercises,
    },
    report: {
      status: remediationsApplied.length > 0 ? 'auto_remediated' : 'passed',
      validatedAt: new Date().toISOString(),
      safetyTier: safetyEval.tier,
      goalSpecLabel: goalSpec.label,
      issues,
      remediationsApplied,
      weeklyMuscleSetEstimates,
      recoveryConflictsDetected,
      nutritionStatus: null,
      evidenceRefIds: Array.from(new Set([...goalSpec.evidenceRefIds, ...safetyEval.evidenceRefIds])),
    },
  };
}

function safetyScreeningOrNull(s?: SafetyScreeningProfile | null): SafetyScreeningProfile | null {
  return s ?? null;
}

/**
 * Audits all days of a generated Physique Architect split for total weekly sets/muscle,
 * age/injury/clinical safety, and contradictory session pairings.
 */
export function validatePhysiqueSplitDays(params: {
  days: PhysiqueDaySplit[];
  profile: Profile;
  fitnessLevel: FitnessLevel;
  goal: string;
  availableEquipment: string[];
  injuries: InjuryFlagKey[];
  workoutLogs?: WorkoutLog[];
  recoveryCheckins?: RecoveryCheckin[];
  safetyScreening?: SafetyScreeningProfile | null;
}): {
  days: PhysiqueDaySplit[];
  report: ContinuousValidationReport;
} {
  const { days, profile, fitnessLevel, goal, availableEquipment, injuries, workoutLogs = [] } = params;
  const screening = normalizeSafetyScreening(params.safetyScreening, profile.food_preferences ?? []);
  const safetyEval = evaluateSafetyScreening(screening, profile, injuries);
  const age = profile.age ?? 28;
  const goalSpec = resolveGoalProgrammingSpec(goal, age);
  const [, maxWeeklySets] = getWeeklySetBounds(goalSpec, fitnessLevel, age);

  const issues: PlanValidationIssue[] = [];
  const remediationsApplied: string[] = [];

  if (safetyEval.blocksUnrestrictedTraining) {
    issues.push({
      id: 'physique-clinical-hold',
      severity: 'error',
      domain: 'safety',
      code: 'CLINICAL_CLEARANCE_REQUIRED',
      message: safetyEval.referralSummary,
      autoFixed: true,
      fixApplied: 'Physique Architect full resistance split paused pending physician clearance; displaying gentle mobility baseline.',
    });
    const gentleEx: PhysiqueExerciseBlueprint = {
      id: 'clinical_hold_mobility_1',
      exerciseName: 'Cat-Cow Stretch',
      category: 'mobility',
      movementPattern: 'mobility',
      biomechanicsSummary: 'Gentle pain-free spinal breathing mobility.',
      primaryMuscles: ['Spine'],
      secondaryMuscles: ['Core'],
      primaryMuscleIds: ['back'],
      secondaryMuscleIds: ['core'],
      sets: 2,
      reps: '6–8 slow breaths',
      restSeconds: 30,
      restLabel: '30 sec',
      targetRpe: 'RPE 3 (Gentle — Stop on any symptom)',
      recoveryHoursRequired: 24,
      startingPosture: 'Supported tabletop on a cushioned mat.',
      breathingCue: 'Slow nasal inhale, relaxed exhale.',
      executionSteps: ['Move only through a comfortable range with zero breath-holding.'],
      commonMistakes: ['Forcing end-range flexion or rushing breathing.'],
      safetyNotes: safetyEval.referralSummary,
      regressionOption: 'Perform seated spinal flexion/extension in a chair.',
      progressionOption: 'Resume progressive blueprint once medical clearance is recorded.',
      suitableAlternatives: ['Childs Pose'],
      selectionReason: 'Safe mobility hold while medical clearance is pending',
      injuryAdapted: true,
    };

    const heldDays: PhysiqueDaySplit[] = [
      {
        dayNumber: 1,
        dayTitle: 'Medical Clearance Hold · Gentle Breath & Mobility',
        focusLabel: 'Clinical Referral Active',
        estimatedMinutes: 10,
        targetMuscles: ['back'],
        recoveryWindowNote: safetyEval.referralSummary,
        exercises: [gentleEx],
      },
    ];

    return {
      days: heldDays,
      report: {
        status: 'blocked_clinical_referral',
        validatedAt: new Date().toISOString(),
        safetyTier: safetyEval.tier,
        goalSpecLabel: goalSpec.label,
        issues,
        remediationsApplied: [issues[0].fixApplied!],
        weeklyMuscleSetEstimates: {},
        recoveryConflictsDetected: 0,
        nutritionStatus: null,
        evidenceRefIds: Array.from(new Set([...safetyEval.evidenceRefIds, ...goalSpec.evidenceRefIds])),
      },
    };
  }

  const effectiveInjuries: InjuryFlagKey[] = [
    ...injuries,
    ...(age >= 60 ? (['high_impact_restricted'] as InjuryFlagKey[]) : []),
    ...(screening.severeJointPain ? (['knee_sensitivity', 'lower_back_strain'] as InjuryFlagKey[]) : []),
  ];

  // Track cumulative weekly sets across all split days per primary muscle
  const runningWeeklySets: Record<AnatomicalMuscleId, number> = {
    chest: 0,
    shoulders: 0,
    back: 0,
    arms: 0,
    core: 0,
    glutes: 0,
    legs: 0,
  };

  const sanitizedDays: PhysiqueDaySplit[] = days.map(day => {
    const nextExercises = day.exercises.map(ex => {
      let updated = { ...ex };
      const spec = EXERCISE_BY_NAME[updated.exerciseName];
      const reasons: string[] = [];

      if (
        (age >= 60 || goal === 'healthy_ageing' || !goalSpec.allowHighImpactPlyometrics) &&
        HIGH_IMPACT_NAMES.has(updated.exerciseName)
      ) {
        reasons.push(`${goalSpec.label} low-impact guardrail`);
      }
      if (fitnessLevel === 'beginner' && spec?.difficulty === 'Advanced') {
        reasons.push(`advanced movement (${updated.exerciseName}) unsuitable for beginner`);
      }
      if (effectiveInjuries.includes('knee_sensitivity') && KNEE_SHEAR_NAMES.has(updated.exerciseName)) {
        reasons.push('knee sensitivity restriction');
      }
      if (effectiveInjuries.includes('lower_back_strain') && HIGH_AXIAL_BACK_NAMES.has(updated.exerciseName)) {
        reasons.push('lower-back axial load restriction');
      }
      if (effectiveInjuries.includes('shoulder_impingement') && OVERHEAD_SHOULDER_NAMES.has(updated.exerciseName)) {
        reasons.push('shoulder overhead restriction');
      }
      if (effectiveInjuries.includes('wrist_strain') && WRIST_FLOOR_NAMES.has(updated.exerciseName)) {
        reasons.push('wrist weight-bearing restriction');
      }

      if (reasons.length > 0) {
        const rep = getJointSafeReplacementName(
          updated.exerciseName,
          updated.category,
          availableEquipment,
          effectiveInjuries,
          age,
          fitnessLevel,
        );
        const repSpec = EXERCISE_BY_NAME[rep];
        const msg = `Day ${day.dayNumber}: replaced "${updated.exerciseName}" with "${rep}" (${reasons.join('; ')}).`;
        issues.push({
          id: `arch-safe-${day.dayNumber}-${updated.id}`,
          severity: 'warning',
          domain: 'safety',
          code: 'AGE_OR_GOAL_IMPACT_REPLACED',
          message: `${updated.exerciseName}: ${reasons.join('; ')}.`,
          autoFixed: true,
          fixApplied: msg,
        });
        remediationsApplied.push(msg);
        updated = {
          ...updated,
          exerciseName: rep,
          category: repSpec?.category ?? updated.category,
          primaryMuscles: repSpec?.primaryMuscles ?? updated.primaryMuscles,
          secondaryMuscles: repSpec?.secondaryMuscles ?? updated.secondaryMuscles,
          primaryMuscleIds: inferAnatomicalMusclesFromNames([rep], repSpec?.primaryMuscles ?? updated.primaryMuscles),
          injuryAdapted: true,
        };
      }

      if (
        goalSpec.goalKey === 'strength' &&
        updated.category !== 'mobility' &&
        updated.category !== 'core' &&
        updated.restSeconds < goalSpec.restCompoundSec
      ) {
        const msg = `Day ${day.dayNumber} (${updated.exerciseName}): raised rest from ${updated.restSeconds}s to ${goalSpec.restCompoundSec}s for strength force recovery.`;
        updated.restSeconds = goalSpec.restCompoundSec;
        updated.restLabel = `${goalSpec.restCompoundSec} sec`;
        issues.push({
          id: `arch-rest-${day.dayNumber}-${updated.id}`,
          severity: 'info',
          domain: 'workout',
          code: 'INSUFFICIENT_STRENGTH_REST',
          message: `${updated.exerciseName} rest interval too brief for Strength protocol.`,
          autoFixed: true,
          fixApplied: msg,
        });
        remediationsApplied.push(msg);
      }

      if (updated.category !== 'mobility' && updated.category !== 'cardio') {
        let convertedToMobility = false;
        for (const m of updated.primaryMuscleIds) {
          const remaining = Math.max(0, maxWeeklySets - runningWeeklySets[m]);
          if (remaining === 0) {
            const msg = `Day ${day.dayNumber} (${updated.exerciseName}): converted surplus ${m} sets to gentle recovery mobility because weekly ${m} ceiling (${maxWeeklySets} sets/wk) was reached.`;
            issues.push({
              id: `arch-vol-zero-${day.dayNumber}-${m}-${updated.id}`,
              severity: 'warning',
              domain: 'workout',
              code: 'WEEKLY_MRV_CAP_APPLIED',
              message: `Weekly ${m} sets reached ${maxWeeklySets}/wk ceiling.`,
              autoFixed: true,
              fixApplied: msg,
            });
            remediationsApplied.push(msg);
            updated = {
              ...updated,
              exerciseName: 'Worlds Greatest Stretch',
              category: 'mobility',
              movementPattern: 'mobility',
              sets: 2,
              reps: '45 sec / side',
              restSeconds: 20,
              restLabel: '20 sec',
              targetRpe: 'RPE 3 (Mobility Recovery)',
              primaryMuscles: ['Hips', 'Spine'],
              primaryMuscleIds: ['legs', 'back'],
              injuryAdapted: true,
            };
            convertedToMobility = true;
            break;
          }
          if (updated.sets > remaining) {
            const msg = `Day ${day.dayNumber} (${updated.exerciseName}): trimmed sets ${updated.sets}→${remaining} so weekly ${m} volume stays within ≤${maxWeeklySets} sets/wk (${fitnessLevel}).`;
            issues.push({
              id: `arch-vol-${day.dayNumber}-${m}-${updated.id}`,
              severity: 'warning',
              domain: 'workout',
              code: 'WEEKLY_MRV_CAP_APPLIED',
              message: `Weekly ${m} sets exceeded ${maxWeeklySets}/wk ceiling.`,
              autoFixed: true,
              fixApplied: msg,
            });
            remediationsApplied.push(msg);
            updated.sets = remaining;
          }
        }
        if (!convertedToMobility) {
          for (const m of updated.primaryMuscleIds) {
            runningWeeklySets[m] += updated.sets;
          }
        }
      }
      return updated;
    });

    return {
      ...day,
      exercises: nextExercises,
    };
  });

  // Check consecutive days targeting same heavy muscle group without recovery spacing
  for (let i = 1; i < sanitizedDays.length; i++) {
    const prev = sanitizedDays[i - 1];
    const curr = sanitizedDays[i];
    const overlap = curr.targetMuscles.filter(
      m => m !== 'core' && prev.targetMuscles.includes(m),
    );
    if (overlap.length > 0 && sanitizedDays.length >= 4 && goalSpec.minInterSessionRecoveryHours >= 48) {
      issues.push({
        id: `split-spacing-${curr.dayNumber}`,
        severity: 'info',
        domain: 'recovery',
        code: 'CONSECUTIVE_MUSCLE_SCHEDULING_NOTE',
        message: `Day ${curr.dayNumber} follows Day ${prev.dayNumber} with shared focus (${overlap.join(', ')}) — schedule a rest day between these two sessions for ≥${goalSpec.minInterSessionRecoveryHours}h recovery.`,
        autoFixed: false,
      });
    }
  }

  const { fatiguedMuscles } = detectRecentlyTrainedMuscles(
    workoutLogs,
    goalSpec.minInterSessionRecoveryHours,
  );

  return {
    days: sanitizedDays,
    report: {
      status: remediationsApplied.length > 0 ? 'auto_remediated' : 'passed',
      validatedAt: new Date().toISOString(),
      safetyTier: safetyEval.tier,
      goalSpecLabel: goalSpec.label,
      issues,
      remediationsApplied,
      weeklyMuscleSetEstimates: runningWeeklySets,
      recoveryConflictsDetected: fatiguedMuscles.length,
      nutritionStatus: null,
      evidenceRefIds: Array.from(new Set([...goalSpec.evidenceRefIds, ...safetyEval.evidenceRefIds])),
    },
  };
}
