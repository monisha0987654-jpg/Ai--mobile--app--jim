import type { Workout, Profile, RecoveryCheckin, WorkoutLog } from '@/types/database';

/**
 * Scores a workout against a user's profile — higher is better.
 * Considers goal, fitness level, location, equipment, duration, and difficulty.
 */
export function scoreWorkoutForProfile(workout: Workout, profile: Profile | null): number {
  if (!profile) return 50;
  let score = 0;

  // Goal alignment (highest weight)
  if (workout.goal_category === profile.goal) score += 30;
  else if (workout.goal_category === 'general_fitness') score += 15;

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
  recovery: RecoveryCheckin | null = null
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

  // If recovery is low, prefer easier workouts
  if (recovery) {
    const score = recovery.recovery_score || computeRecoveryScore(recovery);
    if (score < 50) {
      scored.forEach(item => {
        if (item.workout.difficulty === 'beginner') item.score += 20;
        if (item.workout.difficulty === 'advanced') item.score -= 15;
        if (item.workout.type === 'mobility') item.score += 15;
      });
    } else if (score >= 75) {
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
  } else if (lastFeedback === 'easy') {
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

/**
 * Selects a rescue workout based on duration, equipment, and energy constraints.
 */
export function pickRescueWorkout(
  workouts: Workout[],
  durationMin: number,
  noEquipment: boolean,
  lowEnergy: boolean,
  profile: Profile | null = null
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

  // Low energy → prefer mobility/beginner
  if (lowEnergy) {
    const gentle = filtered.filter(w => w.type === 'mobility' || w.difficulty === 'beginner');
    if (gentle.length) return gentle[0];
  }

  // No equipment → prefer bodyweight
  if (noEquipment) {
    const bodyweight = filtered.filter(
      w => w.equipment.length === 0 || w.equipment.every(e => e === 'bodyweight')
    );
    if (bodyweight.length) return bodyweight[0];
  }

  // Score remaining by profile if available
  if (profile) {
    const scored = filtered.map(w => ({ w, s: scoreWorkoutForProfile(w, profile) }));
    scored.sort((a, b) => b.s - a.s);
    return scored[0]?.w ?? filtered[0] ?? pool[0] ?? null;
  }

  return filtered[0] ?? pool[0] ?? null;
}

export function computeRecoveryScore(checkin: Partial<RecoveryCheckin>): number {
  const energy = checkin.energy ?? 5;
  const sleep = checkin.sleep_quality ?? 5;
  const soreness = checkin.soreness ?? 5;
  const stress = checkin.stress ?? 5;
  const score = Math.round(((energy + sleep + (10 - soreness) + (10 - stress)) / 40) * 100);
  return score;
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
    strength: 'strength',
    body_recomposition: 'body recomposition',
    general_fitness: 'general fitness',
  };
  const goalTraining: Record<string, string> = {
    fat_loss: 'high-intensity movements that maximize calorie burn and metabolic rate',
    muscle_gain: 'progressive overload with compound movements to stimulate muscle growth',
    strength: 'heavy compound lifts that build foundational strength',
    body_recomposition: 'a balance of strength and metabolic work to restructure your body composition',
    general_fitness: 'varied training that improves overall conditioning',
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
    const score = recovery.recovery_score || computeRecoveryScore(recovery);
    if (score >= 75) {
      reasons.push(`Your recovery score is ${score}%. With strong energy and good sleep, I selected a ${workout.difficulty} session to take advantage of your readiness.`);
    } else if (score >= 50) {
      reasons.push(`Your recovery score is ${score}%. I adjusted the workout to ${workout.difficulty} intensity to match your current state.`);
    } else {
      reasons.push(`Your recovery score is ${score}%. I chose a lighter session to keep you active without overtraining.`);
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
