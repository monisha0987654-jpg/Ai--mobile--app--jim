import type { Exercise, FitnessLevel, Profile, RecoveryCheckin, Workout, WorkoutLog } from '@/types/database';
import type { ContinuousValidationReport, SafetyScreeningProfile } from '@/types/safety';
import { EXERCISE_DATABASE, type ExerciseSpec } from '@/lib/exercise-database';
import { resolveGoalProgrammingSpec } from '@/lib/goal-programming';
import { build30DayRestingHrSeries, type WearableMetric } from '@/lib/health-connect';
import { validateAndRemediateWorkoutPlan } from '@/lib/validation-engine';

/**
 * Scores a workout against a user's profile — higher is better.
 * Considers goal, fitness level, location, equipment, duration, age, and difficulty.
 */
export function scoreWorkoutForProfile(workout: Workout, profile: Profile | null): number {
  if (!profile) return 50;
  let score = 0;

  const age = profile.age ?? 28;
  const goalSpec = resolveGoalProgrammingSpec(profile.goal, age);

  // Goal alignment (highest weight)
  if (workout.goal_category === profile.goal) score += 32;
  else if (workout.goal_category === 'general_fitness') score += 14;
  else if (profile.goal === 'healthy_ageing' && workout.type === 'mobility') score += 22;

  if ((age >= 60 || !goalSpec.allowHighImpactPlyometrics) && workout.type === 'hiit') {
    score -= 28;
  }

  // Location match
  if (workout.location === profile.training_location) {
    score += profile.training_location === 'home' ? 25 : 20;
  }

  // Equipment compatibility
  const userEquipment = profile.available_equipment ?? [];
  const workoutEquipment = workout.equipment ?? [];
  const hasAllEquipment = workoutEquipment.every(eq =>
    eq === 'bodyweight' || userEquipment.includes(eq)
  );
  if (hasAllEquipment) score += 25;
  else {
    const partialMatch = workoutEquipment.filter(eq =>
      eq === 'bodyweight' || userEquipment.includes(eq)
    ).length;
    score += Math.round((partialMatch / Math.max(workoutEquipment.length, 1)) * 15);
  }

  // Fitness level alignment
  const levelMap: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const userLevel = levelMap[profile.fitness_level] ?? 0;
  const workoutLevel = levelMap[workout.difficulty] ?? 1;
  const levelDiff = Math.abs(userLevel - workoutLevel);
  if (levelDiff === 0) score += 15;
  else if (levelDiff === 1) score += 8;
  // levelDiff === 2 gets 0

  // Duration match — prefer workouts close to user's preferred duration
  const durationDiff = Math.abs(workout.duration_min - profile.workout_duration_min);
  if (durationDiff <= 5) score += 10;
  else if (durationDiff <= 15) score += 5;
  else if (durationDiff > 30) score -= 5;

  return score;
}

/**
 * Determines if a workout's difficulty should be adjusted based on recent feedback.
 * Returns an adjusted difficulty level or null if no adjustment needed.
 */
export function getAdaptiveDifficulty(
  recentLogs: WorkoutLog[],
  baseDifficulty: string
): string {
  if (!recentLogs.length) return baseDifficulty;

  const feedbackLog = recentLogs.find(
    log => log.difficulty_feedback && log.difficulty_feedback !== ''
  );
  if (!feedbackLog) return baseDifficulty;

  const feedback = feedbackLog.difficulty_feedback;
  const levels = ['beginner', 'intermediate', 'advanced'];
  const currentIdx = levels.indexOf(baseDifficulty);

  // If very hard → step down one level
  if (feedback === 'very_hard' && currentIdx > 0) {
    return levels[currentIdx - 1];
  }
  // If easy and user is not already at advanced → step up one level
  if (feedback === 'easy' && currentIdx < levels.length - 1 && currentIdx >= 0) {
    return levels[currentIdx + 1];
  }
  return baseDifficulty;
}

/**
 * Selects today's workout based on profile, recovery, recent logs, and feedback.
 * Uses a scoring system + day-based rotation to provide variety.
 */
export function pickWorkoutForToday(
  workouts: Workout[],
  profile: Profile | null,
  dayIndex: number,
  recentLogs: WorkoutLog[] = [],
  recovery: RecoveryCheckin | null = null,
  wearableMetrics: WearableMetric[] = [],
): Workout | null {
  if (!workouts.length) return null;

  // Filter to non-rescue workouts only
  const regularWorkouts = workouts.filter(w => !w.is_rescue);
  if (!regularWorkouts.length) return workouts[0];

  // Score each workout
  const scored = regularWorkouts.map(w => ({
    workout: w,
    score: scoreWorkoutForProfile(w, profile),
  }));

  // Missed-workout detection: rebalance toward balanced compound coverage if user fell behind
  const cutoff7d = Date.now() - 7 * 86400000;
  const activeDays7d = new Set(
    recentLogs.filter(l => new Date(l.completed_at).getTime() >= cutoff7d).map(l => l.completed_at.slice(0, 10)),
  ).size;
  const targetDays = profile?.training_days_per_week ?? 4;
  const daysSinceLast = recentLogs[0]?.completed_at
    ? Math.floor((Date.now() - new Date(recentLogs[0].completed_at).getTime()) / 86400000)
    : null;
  if (recentLogs.length > 0 && activeDays7d < targetDays && (daysSinceLast === null || daysSinceLast >= 2)) {
    scored.forEach(item => {
      if (item.workout.exercises.length >= 5 && item.workout.type !== 'hiit') {
        item.score += 12;
      }
      if (daysSinceLast !== null && daysSinceLast >= 5 && item.workout.difficulty === 'advanced') {
        item.score -= 14;
      }
    });
  }

  // Health Connect RHR elevation guard
  const hrSeries = build30DayRestingHrSeries(wearableMetrics);
  const rhrElevated =
    hrSeries.latestRestingHr !== null &&
    hrSeries.averageRestingHr !== null &&
    hrSeries.syncedHrDays >= 3 &&
    hrSeries.latestRestingHr - hrSeries.averageRestingHr >= 4.5;
  if (rhrElevated) {
    scored.forEach(item => {
      if (item.workout.type === 'mobility' || item.workout.difficulty === 'beginner') item.score += 16;
      if (item.workout.type === 'hiit' || item.workout.difficulty === 'advanced') item.score -= 14;
    });
  }

  // If recovery is low (<50%), automatically adapt into a Low-Impact Mobility & Light Blood-Flow session
  const effectiveRecoveryScore = recovery
    ? recovery.sleep_hours !== null && recovery.sleep_hours !== undefined
      ? computeRecoveryScore(recovery)
      : recovery.recovery_score || computeRecoveryScore(recovery)
    : null;

  if (effectiveRecoveryScore !== null && effectiveRecoveryScore < 50) {
    return buildLowImpactRecoverySession(effectiveRecoveryScore, recovery, profile);
  }

  if (recovery) {
    const score = effectiveRecoveryScore ?? 70;
    if (score >= 75 && !rhrElevated) {
      scored.forEach(item => {
        if (item.workout.difficulty === 'advanced') item.score += 10;
      });
    }
  }

  // If user reported very_hard recently, prefer easier workouts
  const lastFeedback = recentLogs.find(l => l.difficulty_feedback)?.difficulty_feedback;
  if (lastFeedback === 'very_hard') {
    scored.forEach(item => {
      if (item.workout.difficulty === 'beginner') item.score += 15;
      if (item.workout.difficulty === 'advanced') item.score -= 10;
    });
  } else if (lastFeedback === 'hard') {
    scored.forEach(item => {
      if (item.workout.difficulty === 'advanced') item.score -= 5;
      if (item.workout.difficulty === 'beginner') item.score += 5;
    });
  } else if (lastFeedback === 'easy' && !rhrElevated) {
    scored.forEach(item => {
      if (item.workout.difficulty === 'intermediate') item.score += 10;
    });
  }

  // Avoid giving the same workout as last session
  const lastWorkoutName = recentLogs[0]?.workout_name;
  if (lastWorkoutName) {
    scored.forEach(item => {
      if (item.workout.name === lastWorkoutName) item.score -= 25;
    });
  }

  // Sort by score
  scored.sort((a, b) => b.score - a.score);

  // Pick from top 3 with day-based rotation for variety
  const topN = Math.min(3, scored.length);
  const selected = scored[dayIndex % topN];

  return selected?.workout ?? scored[0]?.workout ?? regularWorkouts[0];
}

export function buildLowImpactRecoverySession(
  recoveryScore: number,
  recovery: RecoveryCheckin | null,
  profile: Profile | null,
): Workout {
  const sleepText =
    recovery?.sleep_hours !== null && recovery?.sleep_hours !== undefined
      ? `${recovery.sleep_hours.toFixed(1)}h sleep`
      : `sleep quality ${recovery?.sleep_quality ?? 4}/10`;
  const sorenessText = `fatigue/soreness ${recovery?.soreness ?? 7}/10`;

  const recoveryCandidates = EXERCISE_DATABASE.filter(
    ex =>
      ex.category === 'mobility' ||
      ex.name === 'Glute Bridge' ||
      ex.name === 'Dead Bug',
  );

  const preferredOrder = [
    'Cat-Cow Spinal Flow',
    "World's Greatest Stretch",
    'Hip Flexor Lunge Stretch',
    'Glute Bridge',
    'Dead Bug',
    "Child's Pose Recovery",
  ];

  const orderedSpecs: ExerciseSpec[] = [];
  for (const name of preferredOrder) {
    const match = recoveryCandidates.find(e => e.name === name);
    if (match) orderedSpecs.push(match);
  }
  for (const ex of recoveryCandidates) {
    if (orderedSpecs.length >= 5) break;
    if (!orderedSpecs.some(s => s.name === ex.name)) orderedSpecs.push(ex);
  }

  const exercises: Exercise[] = orderedSpecs.slice(0, 5).map(spec => ({
    name: spec.name,
    sets: 2,
    reps: spec.category === 'mobility' ? '40 sec slow flow' : '8–10 light blood-flow reps',
    rest: '45 sec',
    category: spec.category === 'mobility' ? 'mobility' : 'core',
    muscle_groups: spec.primaryMuscles,
    equipment: 'Bodyweight',
    difficulty: 'beginner',
  }));

  const adaptationNote = `Readiness is ${recoveryScore}% (<50% due to ${sleepText} & ${sorenessText}). Replaced high-load training with low-impact joint mobility & gentle blood-flow to prevent injury and burnout.`;

  return {
    id: `recovery-adapted-${profile?.id ?? 'user'}`,
    name: 'Low-Impact Mobility & Light Blood-Flow Session',
    type: 'mobility',
    description: adaptationNote,
    duration_min: Math.min(25, Math.max(15, profile?.workout_duration_min ?? 20)),
    difficulty: 'beginner',
    equipment: ['bodyweight'],
    location: profile?.training_location ?? 'home',
    goal_category: 'general_fitness',
    exercises,
    is_rescue: false,
    rescue_duration_min: null,
    created_at: new Date().toISOString(),
    is_recovery_adapted: true,
    recovery_adaptation_note: adaptationNote,
  };
}

export function pickAndValidateWorkoutForToday(
  workouts: Workout[],
  profile: Profile | null,
  dayIndex: number,
  recentLogs: WorkoutLog[] = [],
  recovery: RecoveryCheckin | null = null,
  safetyScreening: SafetyScreeningProfile | null = null,
  wearableMetrics: WearableMetric[] = [],
): { workout: Workout | null; report: ContinuousValidationReport | null } {
  const picked = pickWorkoutForToday(workouts, profile, dayIndex, recentLogs, recovery, wearableMetrics);
  if (!picked || !profile) return { workout: picked, report: null };
  const result = validateAndRemediateWorkoutPlan({
    workout: picked,
    profile,
    recentLogs,
    recovery,
    safetyScreening,
  });
  return {
    workout: {
      ...result.workout,
      is_recovery_adapted: picked.is_recovery_adapted,
      recovery_adaptation_note: picked.recovery_adaptation_note,
    },
    report: result.report,
  };
}

/**
 * Selects a rescue workout based on duration, equipment, energy constraints, and safety screening.
 */
export function pickRescueWorkout(
  workouts: Workout[],
  durationMin: number,
  noEquipment: boolean,
  lowEnergy: boolean,
  profile: Profile | null = null,
  safetyScreening: SafetyScreeningProfile | null = null,
): Workout | null {
  let pool = workouts.filter(w => w.is_rescue);

  // Filter by duration
  let filtered = pool.filter(w => w.rescue_duration_min === durationMin);
  if (!filtered.length) {
    // Pick closest duration
    const byClosest = [...pool].sort(
      (a, b) => Math.abs((a.rescue_duration_min ?? 99) - durationMin) - Math.abs((b.rescue_duration_min ?? 99) - durationMin)
    );
    filtered = byClosest.slice(0, 3);
  }

  let candidate: Workout | null = null;

  // Low energy -> prefer mobility/beginner
  if (lowEnergy) {
    const gentle = filtered.filter(w => w.type === 'mobility' || w.difficulty === 'beginner');
    if (gentle.length) candidate = gentle[0];
  }

  // No equipment -> prefer bodyweight
  if (!candidate && noEquipment) {
    const bodyweight = filtered.filter(
      w => w.equipment.length === 0 || w.equipment.every(e => e === 'bodyweight')
    );
    if (bodyweight.length) candidate = bodyweight[0];
  }

  // Score remaining by profile if available
  if (!candidate && profile) {
    const scored = filtered.map(w => ({ w, s: scoreWorkoutForProfile(w, profile) }));
    scored.sort((a, b) => b.s - a.s);
    candidate = scored[0]?.w ?? filtered[0] ?? pool[0] ?? null;
  }

  candidate = candidate ?? filtered[0] ?? pool[0] ?? null;
  if (!candidate || !profile) return candidate;

  return validateAndRemediateWorkoutPlan({
    workout: candidate,
    profile,
    safetyScreening,
  }).workout;
}

export function computeRecoveryScore(checkin: Partial<RecoveryCheckin>): number {
  const energy = checkin.energy ?? 5;
  const sleepQuality = checkin.sleep_quality ?? 5;
  const soreness = checkin.soreness ?? 5;
  const stress = checkin.stress ?? 5;

  if (checkin.sleep_hours !== null && checkin.sleep_hours !== undefined) {
    const hrs = Math.max(2, Math.min(11, checkin.sleep_hours));
    // Map sleep hours onto a 1-10 readiness component (7.5-9h -> 9.5-10, 6h -> 5.5, <=4.5h -> 2)
    const sleepHoursScore =
      hrs >= 8
        ? 10
        : hrs >= 7
        ? 8 + (hrs - 7) * 2
        : hrs >= 5
        ? 3.5 + (hrs - 5) * 2.25
        : Math.max(1, 3.5 - (5 - hrs) * 1.25);

    const blendedSleep = sleepQuality * 0.45 + sleepHoursScore * 0.55;
    // Weight recovery heavily toward sleep hours + fatigue/soreness (10 - soreness)
    const weightedTotal =
      energy * 0.2 +
      blendedSleep * 0.35 +
      (10 - soreness) * 0.3 +
      (10 - stress) * 0.15;
    return Math.max(0, Math.min(100, Math.round(weightedTotal * 10)));
  }

  const score = Math.round(((energy + sleepQuality + (10 - soreness) + (10 - stress)) / 40) * 100);
  return Math.max(0, Math.min(100, score));
}

export function getRecoveryLabel(score: number): { label: string; color: string } {
  if (score >= 75) return { label: 'Optimized', color: '#7DD3A0' };
  if (score >= 50) return { label: 'Moderate', color: '#D4A547' };
  return { label: 'Needs Rest', color: '#F87171' };
}

export function getWorkoutDifficultyColor(difficulty: string): string {
  switch (difficulty) {
    case 'beginner': return '#7DD3A0';
    case 'intermediate': return '#D4A547';
    case 'advanced': return '#F87171';
    default: return '#9B9BA8';
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Generates the "WHY ARIA CHOSE THIS" explanation using actual profile data.
 */
export function generateWhyReasons(
  profile: Profile | null,
  recovery: RecoveryCheckin | null,
  workout: Workout | null,
  recentLogs: WorkoutLog[] = []
): string[] {
  if (!profile || !workout) return ["Today's workout was selected to match your profile and current state."];

  const reasons: string[] = [];

  // Goal alignment
  const goalLabels: Record<string, string> = {
    fat_loss: 'fat loss',
    muscle_gain: 'muscle gain',
    strength: 'strength development',
    body_recomposition: 'body recomposition',
    glute_leg_development: 'glute & lower-body development',
    athletic_performance: 'athletic performance',
    general_fitness: 'general fitness',
    healthy_ageing: 'healthy ageing & longevity',
  };
  const goalTraining: Record<string, string> = {
    fat_loss: 'structured resistance work paired with calorie-expending conditioning that protects lean muscle',
    muscle_gain: 'progressive overload across hypertrophy rep ranges and controlled mechanical tension',
    strength: 'heavy multi-joint compound lifts with longer ATP-PC rest intervals',
    body_recomposition: 'a balance of resistance tension and metabolic work to reshape body composition',
    glute_leg_development: 'hip hinges, squats, and unilateral glute/quad work paired with torso stability',
    athletic_performance: 'explosive power, unilateral deceleration control, and multi-planar core work',
    general_fitness: 'varied functional strength, aerobic stamina, and joint mobility',
    healthy_ageing: 'low-impact strength, balance, posture, and controlled joint mobility without high ballistic stress',
  };
  reasons.push(
    `Your goal is ${goalLabels[profile.goal] ?? profile.goal}. This session features ${goalTraining[profile.goal] ?? 'balanced training'} aligned with that objective.`
  );

  // Duration match
  reasons.push(
    `The session is ${workout.duration_min} minutes, close to your preferred workout duration of ${profile.workout_duration_min} minutes.`
  );

  // Location + equipment
  if (profile.training_location === 'home') {
    const eq = profile.available_equipment?.length
      ? profile.available_equipment.join(', ')
      : 'bodyweight only';
    reasons.push(`You train at home, so this workout uses: ${eq}.`);
  } else {
    reasons.push('You have gym access, so this workout takes advantage of full equipment availability.');
  }

  // Fitness level
  reasons.push(
    `Your fitness level is ${profile.fitness_level}. The exercise selection and volume are calibrated for someone at your stage.`
  );

  // Recovery-based
  if (recovery) {
    const score =
      recovery.sleep_hours !== null && recovery.sleep_hours !== undefined
        ? computeRecoveryScore(recovery)
        : recovery.recovery_score || computeRecoveryScore(recovery);
    const sleepInfo =
      recovery.sleep_hours !== null && recovery.sleep_hours !== undefined
        ? ` (${recovery.sleep_hours.toFixed(1)}h sleep, fatigue/soreness ${recovery.soreness}/10)`
        : '';
    if (score >= 75) {
      reasons.push(`Your recovery score is ${score}%${sleepInfo}. With strong energy and good sleep, I selected a ${workout.difficulty} session to take advantage of your readiness.`);
    } else if (score >= 50) {
      reasons.push(`Your recovery score is ${score}%${sleepInfo}. I adjusted the workout to ${workout.difficulty} intensity to match your current state.`);
    } else {
      reasons.push(`Your recovery score is ${score}% (<50%)${sleepInfo}. I automatically converted today's plan into a low-impact mobility & light blood-flow session to protect joints and prevent burnout.`);
    }
  }

  // Recent feedback adaptation
  const lastFeedback = recentLogs.find(l => l.difficulty_feedback)?.difficulty_feedback;
  if (lastFeedback === 'very_hard') {
    reasons.push('Your last workout felt very hard, so I selected a more manageable session today.');
  } else if (lastFeedback === 'hard') {
    reasons.push('Your last workout felt hard — I eased off slightly while keeping the session effective.');
  } else if (lastFeedback === 'easy') {
    reasons.push('Your last workout felt easy, so I maintained or slightly increased the challenge.');
  } else if (lastFeedback === 'good') {
    reasons.push('Your last workout felt good — continuing at this level with gradual progression.');
  }

  return reasons;
}

/**
 * Parses rest time string to seconds
 */
export function parseRestSeconds(rest: string): number {
  const match = rest.match(/(\d+)\s*sec/i);
  if (match) return parseInt(match[1]);
  const minMatch = rest.match(/(\d+)\s*min/i);
  if (minMatch) return parseInt(minMatch[1]) * 60;
  return 45; // default
}

export type SmartWorkoutFocus =
  | 'full_body'
  | 'strength'
  | 'hypertrophy'
  | 'fat_loss'
  | 'glute_leg_development'
  | 'athletic_performance'
  | 'healthy_ageing'
  | 'mobility';

export interface SmartWorkoutRequest {
  focus: SmartWorkoutFocus;
  level: FitnessLevel;
  durationMin: number;
  equipment: string[];
  daysPerWeek: number;
}

export interface SmartWorkoutResult {
  workout: Workout;
  adaptationNotes: string[];
  weeklySplitAdvice: string;
  validationReport?: ContinuousValidationReport;
}

export function getLevelCalibrationMeta(level: string): {
  label: string;
  volumeCue: string;
  restCue: string;
  tempoCue: string;
} {
  switch (level) {
    case 'beginner':
      return {
        label: 'Beginner Foundation',
        volumeCue: '2–3 controlled sets · Focus on clean posture & full range',
        restCue: '60–90s full recovery between sets',
        tempoCue: '2s lower · 1s pause · crisp press',
      };
    case 'advanced':
      return {
        label: 'Advanced Performance',
        volumeCue: '4–5 working sets · Progressive overload & RPE 8–9',
        restCue: '75–120s for heavy compounds, 45s supersets',
        tempoCue: '3-1-X-0 controlled eccentric + explosive drive',
      };
    default:
      return {
        label: 'Intermediate Progression',
        volumeCue: '3–4 balanced sets · Double progression (add reps then weight)',
        restCue: '60–75s compound rest · 45s accessories',
        tempoCue: '2-0-1-0 steady athletic tempo',
      };
  }
}

export function generateSmartWorkout(
  request: SmartWorkoutRequest,
  profile: Profile,
  recentLogs: WorkoutLog[],
  recovery: RecoveryCheckin | null,
  dislikedExercises: string[] = [],
  safetyScreening: SafetyScreeningProfile | null = null,
): SmartWorkoutResult {
  const age = profile.age ?? 28;
  const effectiveGoalForSpec =
    request.focus === 'hypertrophy'
      ? 'muscle_gain'
      : request.focus === 'full_body' || request.focus === 'mobility'
      ? profile.goal
      : request.focus;
  const goalSpec = resolveGoalProgrammingSpec(effectiveGoalForSpec, age);

  const eqSet = new Set(
    request.equipment.length > 0 ? request.equipment.map(e => e.toLowerCase()) : ['bodyweight'],
  );
  eqSet.add('bodyweight');

  const isEquipmentCompatible = (ex: ExerciseSpec): boolean => {
    const tags = ex.equipmentTags.map(t => t.toLowerCase());
    if (tags.includes('bodyweight') || tags.includes('no equipment') || ex.equipmentProp === 'none' || ex.equipmentProp === 'mat') {
      return true;
    }
    return tags.some(t => {
      if (t.includes('dumbbell') && eqSet.has('dumbbells')) return true;
      if (t.includes('barbell') && eqSet.has('barbell')) return true;
      if (t.includes('kettlebell') && eqSet.has('kettlebell')) return true;
      if (t.includes('bench') && eqSet.has('bench')) return true;
      if ((t.includes('pull-up') || t.includes('pullup')) && eqSet.has('pullup_bar')) return true;
      if (t.includes('band') && eqSet.has('dumbbells')) return true;
      return eqSet.has(t);
    });
  };

  const levelRank: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  const targetRank = levelRank[request.level] ?? 1;
  const lowImpactOnly = age >= 60 || request.focus === 'healthy_ageing' || !goalSpec.allowHighImpactPlyometrics;
  const highImpactNames = new Set(['Jump Squats', 'Burpees', 'Jumping Jacks', 'High Knees']);

  const pool = EXERCISE_DATABASE.filter(ex => {
    if (!isEquipmentCompatible(ex)) return false;
    if (dislikedExercises.some(d => ex.name.toLowerCase().includes(d.toLowerCase()))) return false;
    const exRank = levelRank[ex.difficulty.toLowerCase()] ?? 1;
    if (request.level === 'beginner' && exRank > 1) return false;
    if (lowImpactOnly && highImpactNames.has(ex.name)) return false;
    return true;
  });

  const scoreExercise = (ex: ExerciseSpec): number => {
    let score = 0;
    const exRank = levelRank[ex.difficulty.toLowerCase()] ?? 1;
    score += exRank === targetRank ? 20 : 8;

    if (request.focus === 'mobility' && ex.category === 'mobility') score += 40;
    else if (request.focus === 'healthy_ageing') {
      if (ex.category === 'mobility' || ex.name === 'Glute Bridge' || ex.name === 'Goblet Squat' || ex.name === 'Dumbbell Rows') score += 34;
      else if (ex.category === 'cardio') score -= 20;
    } else if (request.focus === 'glute_leg_development') {
      if (ex.category === 'lower_body' || ex.primaryMuscles.some(m => m.toLowerCase().includes('glute') || m.toLowerCase().includes('hamstring'))) score += 36;
    } else if (request.focus === 'athletic_performance') {
      if (ex.name.includes('Swing') || ex.name.includes('Lunge') || ex.name.includes('Thruster') || ex.category === 'cardio' || ex.category === 'core') score += 32;
    } else if (request.focus === 'fat_loss' && (ex.category === 'cardio' || ex.category === 'core' || ex.category === 'lower_body')) score += 28;
    else if (request.focus === 'strength' && (ex.category === 'lower_body' || ex.category === 'upper_body') && !ex.equipmentTags.includes('Bodyweight')) score += 28;
    else if (request.focus === 'hypertrophy' && (ex.category === 'upper_body' || ex.category === 'lower_body')) score += 26;
    else if (request.focus === 'full_body' && ex.category !== 'mobility') score += 22;

    if (!ex.equipmentTags.includes('Bodyweight') && ex.equipmentProp !== 'none') score += 6;
    return score;
  };

  const targetExerciseCount =
    request.durationMin <= 15 ? 4 : request.durationMin <= 25 ? 5 : request.durationMin <= 45 ? 6 : 7;

  const ranked = [...pool].sort((a, b) => scoreExercise(b) - scoreExercise(a));

  const desiredCategories: ExerciseSpec['category'][] =
    request.focus === 'mobility'
      ? ['mobility', 'core']
      : request.focus === 'healthy_ageing'
      ? ['lower_body', 'upper_body', 'core', 'mobility']
      : request.focus === 'fat_loss' || request.focus === 'athletic_performance'
      ? ['lower_body', 'upper_body', 'cardio', 'core']
      : request.focus === 'glute_leg_development'
      ? ['lower_body', 'core', 'upper_body']
      : ['lower_body', 'upper_body', 'core'];

  const chosenSpecs: ExerciseSpec[] = [];
  const usedNames = new Set<string>();

  for (const cat of desiredCategories) {
    const match = ranked.find(ex => ex.category === cat && !usedNames.has(ex.name));
    if (match && chosenSpecs.length < targetExerciseCount) {
      chosenSpecs.push(match);
      usedNames.add(match.name);
    }
  }
  for (const ex of ranked) {
    if (chosenSpecs.length >= targetExerciseCount) break;
    if (!usedNames.has(ex.name)) {
      chosenSpecs.push(ex);
      usedNames.add(ex.name);
    }
  }

  const recoveryScore = recovery ? recovery.recovery_score || computeRecoveryScore(recovery) : 74;
  const lastFeedback = recentLogs[0]?.difficulty_feedback ?? null;
  const lastCompletion = recentLogs[0]?.completion_pct ?? 100;

  let setDelta = 0;
  let restAdjust = 0;
  const adaptationNotes: string[] = [];

  if (recoveryScore < 54 || lastFeedback === 'very_hard' || lastCompletion < 65) {
    setDelta = -1;
    restAdjust = 15;
    adaptationNotes.push(
      `Recovery-protected scaling (-1 working set, +15s rest) after ${
        recoveryScore < 54 ? `${recoveryScore}% readiness` : 'intense prior session'
      }.`,
    );
  } else if (recoveryScore >= 78 && (lastFeedback === 'easy' || lastFeedback === 'good')) {
    setDelta = 1;
    adaptationNotes.push(
      `Progressive overload boost (+1 working set on compounds) backed by ${recoveryScore}% readiness.`,
    );
  } else {
    adaptationNotes.push(`Balanced ${request.level} working volume aligned to ${goalSpec.label}.`);
  }

  const baseSets = request.level === 'beginner' ? 3 : request.level === 'advanced' ? 4 : 3;
  const baseRest =
    request.focus === 'mobility'
      ? 30
      : goalSpec.restCompoundSec;

  const exercises: Exercise[] = chosenSpecs.map((spec, idx) => {
    const sets = Math.max(2, Math.min(5, baseSets + (idx < 2 ? setDelta : 0)));
    const reps =
      request.focus === 'mobility'
        ? '40 sec slow flow'
        : spec.category === 'cardio'
        ? '35 sec controlled'
        : goalSpec.repRangeCompound;
    const restSec = Math.max(25, baseRest + restAdjust);
    return {
      name: spec.name,
      sets,
      reps,
      rest: `${restSec} sec`,
      category: spec.category,
      muscle_groups: spec.primaryMuscles,
      equipment: spec.requiredEquipment,
      difficulty: spec.difficulty.toLowerCase(),
    };
  });

  const focusNames: Record<SmartWorkoutFocus, string> = {
    full_body: 'Smart Full Body Blueprint',
    strength: 'Adaptive Strength Builder',
    hypertrophy: 'Custom Hypertrophy Split',
    fat_loss: 'Metabolic Burn Protocol',
    glute_leg_development: 'Glute & Lower-Body Architecture',
    athletic_performance: 'Athletic Power & Conditioning',
    healthy_ageing: 'Longevity, Balance & Joint Strength',
    mobility: 'Joint Decompression & Flow',
  };

  const weeklySplitAdvice =
    request.daysPerWeek <= 3
      ? `${request.daysPerWeek}d/wk Full-Body Rhythm · Train Mon/Wed/Fri with ≥${goalSpec.minInterSessionRecoveryHours}h recovery windows.`
      : request.daysPerWeek === 4
      ? `4d/wk Upper / Lower Split · Ideal ${goalSpec.label} + recovery balance.`
      : `${request.daysPerWeek}d/wk Push / Pull / Legs + Conditioning · Cycle intense & mobility days.`;

  adaptationNotes.push(`Calibrated for ${goalSpec.label} (${goalSpec.rpeRange} · ${goalSpec.intensityPct1Rm}).`);

  const rawWorkout: Workout = {
    id: `smart-gen-${Date.now()}`,
    name: `${focusNames[request.focus]} (${request.durationMin}m)`,
    type:
      request.focus === 'fat_loss'
        ? 'hiit'
        : request.focus === 'mobility' || request.focus === 'healthy_ageing'
        ? 'mobility'
        : request.focus === 'hypertrophy' || request.focus === 'glute_leg_development'
        ? 'hypertrophy'
        : 'strength',
    description: `Smart-generated ${request.level} session using ${
      request.equipment.join(', ') || 'bodyweight'
    }, tailored to ${request.daysPerWeek} sessions/week and live performance feedback.`,
    duration_min: request.durationMin,
    difficulty: request.level,
    equipment: request.equipment.length > 0 ? request.equipment : ['bodyweight'],
    location: request.equipment.some(e => e === 'barbell' || e === 'bench') ? 'gym' : 'home',
    goal_category: effectiveGoalForSpec,
    exercises,
    is_rescue: false,
    rescue_duration_min: null,
    created_at: new Date().toISOString(),
  };

  const validated = validateAndRemediateWorkoutPlan({
    workout: rawWorkout,
    profile,
    recentLogs,
    recovery,
    safetyScreening,
  });

  if (validated.report.remediationsApplied.length > 0) {
    adaptationNotes.push(...validated.report.remediationsApplied.slice(0, 2));
  }

  return {
    workout: validated.workout,
    adaptationNotes,
    weeklySplitAdvice,
    validationReport: validated.report,
  };
}
