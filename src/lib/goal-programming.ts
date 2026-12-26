import type { FitnessLevel, Goal, Profile, WorkoutLog } from '@/types/database';
import type { AnatomicalMuscleId } from '@/types/physique';
import type { GoalProgrammingSpec } from '@/types/safety';

export const GOAL_PROGRAMMING_SPECS: Record<Goal, GoalProgrammingSpec> = {
  muscle_gain: {
    goalKey: 'muscle_gain',
    label: 'Muscle Hypertrophy',
    shortSubtitle: 'Mechanical tension, metabolic stress & progressive set volume',
    primaryMechanism: 'Moderate-to-high mechanical tension (65–80% 1RM) across 8–12 rep brackets with controlled eccentrics.',
    repRangeCompound: '6–10 reps',
    repRangeAccessory: '10–15 reps',
    intensityPct1Rm: '65–80% 1RM',
    rpeRange: 'RPE 7.5–9 (1–2 RIR)',
    restCompoundSec: 90,
    restAccessorySec: 60,
    weeklySetsPerMuscle: {
      beginner: [6, 10],
      intermediate: [10, 18],
      advanced: [12, 22],
    },
    recommendedFrequencyPerWeek: [3, 6],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 20,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Double progression: hit top of rep range cleanly across all sets before adding 2–5% load.',
    cardioGuideline: '2×20 min low-impact Zone 2 aerobic sessions to support work capacity without interfering with hypertrophy.',
    evidenceRefIds: ['acsm_progression_2009', 'schoenfeld_volume_2017'],
  },
  strength: {
    goalKey: 'strength',
    label: 'Strength Development',
    shortSubtitle: 'High-force neural recruitment, longer rest & compound mastery',
    primaryMechanism: 'High mechanical load (80–90% 1RM) with full neuromuscular recovery between working sets.',
    repRangeCompound: '3–6 reps (5–8 novice)',
    repRangeAccessory: '6–10 reps',
    intensityPct1Rm: '80–90% 1RM',
    rpeRange: 'RPE 8–9 (1–2 RIR)',
    restCompoundSec: 150,
    restAccessorySec: 90,
    weeklySetsPerMuscle: {
      beginner: [6, 10],
      intermediate: [8, 14],
      advanced: [10, 16],
    },
    recommendedFrequencyPerWeek: [3, 5],
    minInterSessionRecoveryHours: 72,
    maxWeeklyVolumeJumpPct: 15,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Linear / wave load progression (+2.5 kg upper, +2.5–5 kg lower) while preserving crisp bar velocity.',
    cardioGuideline: '1–2×25 min moderate aerobic sessions spaced away from heavy lower-body compound days.',
    evidenceRefIds: ['acsm_progression_2009', 'recovery_inter_session_consensus'],
  },
  fat_loss: {
    goalKey: 'fat_loss',
    label: 'Fat Loss & Fitness',
    shortSubtitle: 'Lean-mass retention resistance + sustainable energy expenditure',
    primaryMechanism: 'Moderate compound strength work to preserve fat-free mass paired with joint-friendly conditioning.',
    repRangeCompound: '8–12 reps',
    repRangeAccessory: '12–15 reps',
    intensityPct1Rm: '65–75% 1RM',
    rpeRange: 'RPE 7–8 (2–3 RIR)',
    restCompoundSec: 60,
    restAccessorySec: 45,
    weeklySetsPerMuscle: {
      beginner: [6, 9],
      intermediate: [8, 14],
      advanced: [10, 16],
    },
    recommendedFrequencyPerWeek: [3, 5],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 15,
    allowHighImpactPlyometrics: true,
    progressionModel: 'Maintain working strength loads during mild energy deficit (~15–20%); add low-impact step density before extra HIIT.',
    cardioGuideline: '150–250 min/wk Zone 2 + optional 1–2 short metabolic finishers (non-consecutive days).',
    evidenceRefIds: ['who_pa_2020', 'issn_protein_2017'],
  },
  glute_leg_development: {
    goalKey: 'glute_leg_development',
    label: 'Glute & Leg Development',
    shortSubtitle: 'Posterior-chain hinge, bridge & unilateral squat specialization',
    primaryMechanism: 'Multi-vector lower-body stimulus combining hip extension (bridges/hinges), knee flexion, and frontal-plane stabilization.',
    repRangeCompound: '8–12 reps',
    repRangeAccessory: '12–16 reps',
    intensityPct1Rm: '65–80% 1RM',
    rpeRange: 'RPE 7.5–9 (1–2 RIR)',
    restCompoundSec: 90,
    restAccessorySec: 60,
    weeklySetsPerMuscle: {
      beginner: [6, 10],
      intermediate: [12, 18],
      advanced: [14, 20],
    },
    recommendedFrequencyPerWeek: [3, 5],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 18,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Double progression on glute bridges, RDLs, and split squats; alternate knee-dominant and hip-dominant days.',
    cardioGuideline: 'Incline walking or cycling 2×20 min; avoid excessive high-impact running that blunts lower-body recovery.',
    evidenceRefIds: ['schoenfeld_volume_2017', 'acsm_progression_2009'],
  },
  athletic_performance: {
    goalKey: 'athletic_performance',
    label: 'Athletic Performance',
    shortSubtitle: 'Rate of force development, unilateral power & energy-system agility',
    primaryMechanism: 'Explosive concentric intent after thorough warm-up, followed by unilateral strength and multi-planar core transfer.',
    repRangeCompound: '3–6 explosive / 6–8 strength',
    repRangeAccessory: '8–12 controlled',
    intensityPct1Rm: '50–85% 1RM (velocity-guided)',
    rpeRange: 'RPE 7–8.5 (never grind power reps)',
    restCompoundSec: 105,
    restAccessorySec: 60,
    weeklySetsPerMuscle: {
      beginner: [6, 10],
      intermediate: [8, 14],
      advanced: [10, 16],
    },
    recommendedFrequencyPerWeek: [3, 5],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 15,
    allowHighImpactPlyometrics: true,
    progressionModel: 'Quality-first velocity & crisp landing mechanics before increasing plyometric contacts or load.',
    cardioGuideline: 'Polarized conditioning: 2 aerobic base sessions + 1 anaerobic sprint/shuttle interval session.',
    evidenceRefIds: ['acsm_progression_2009', 'recovery_inter_session_consensus'],
  },
  general_fitness: {
    goalKey: 'general_fitness',
    label: 'General Fitness & Longevity',
    shortSubtitle: 'Balanced strength, cardiovascular stamina & daily joint mobility',
    primaryMechanism: 'Full-spectrum movement competency across push, pull, squat, hinge, carry, core, and aerobic stamina.',
    repRangeCompound: '8–12 reps',
    repRangeAccessory: '10–15 reps',
    intensityPct1Rm: '60–75% 1RM',
    rpeRange: 'RPE 6.5–8 (2–3 RIR)',
    restCompoundSec: 60,
    restAccessorySec: 45,
    weeklySetsPerMuscle: {
      beginner: [6, 9],
      intermediate: [8, 12],
      advanced: [10, 14],
    },
    recommendedFrequencyPerWeek: [2, 5],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 20,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Steady consistency across 150+ min weekly movement + 2–4 full-body resistance sessions.',
    cardioGuideline: 'WHO 2020 baseline: ≥150 min/wk moderate aerobic movement or 75 min vigorous + mobility.',
    evidenceRefIds: ['who_pa_2020', 'acsm_progression_2009'],
  },
  healthy_ageing: {
    goalKey: 'healthy_ageing',
    label: 'Healthy Ageing & Mobility',
    shortSubtitle: 'Bone-protective strength, balance, posture & 48–72h joint recovery',
    primaryMechanism: 'Controlled multi-joint strength (sit-to-stand, rows, hip hinges), single-leg balance, and spinal/thoracic mobility.',
    repRangeCompound: '8–12 controlled reps',
    repRangeAccessory: '10–14 reps (2s eccentric)',
    intensityPct1Rm: '55–72% 1RM',
    rpeRange: 'RPE 6–7.5 (2–4 RIR)',
    restCompoundSec: 90,
    restAccessorySec: 60,
    weeklySetsPerMuscle: {
      beginner: [4, 8],
      intermediate: [6, 10],
      advanced: [8, 12],
    },
    recommendedFrequencyPerWeek: [2, 4],
    minInterSessionRecoveryHours: 72,
    maxWeeklyVolumeJumpPct: 12,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Prioritize pain-free range of motion and balance mastery for 2–3 weeks before subtle load increases.',
    cardioGuideline: 'Brisk walking, cycling, or swimming 150 min/wk + ≥3 days/wk balance & posture drills.',
    evidenceRefIds: ['nsca_older_adults_2019', 'who_pa_2020'],
  },
  body_recomposition: {
    goalKey: 'body_recomposition',
    label: 'Body Recomposition',
    shortSubtitle: 'Simultaneous muscle protein synthesis & gradual fat reduction',
    primaryMechanism: 'Hypertrophy-focused compound resistance at maintenance or slight calorie deficit with high protein intake.',
    repRangeCompound: '8–12 reps',
    repRangeAccessory: '10–15 reps',
    intensityPct1Rm: '65–80% 1RM',
    rpeRange: 'RPE 7.5–8.5 (2 RIR)',
    restCompoundSec: 75,
    restAccessorySec: 55,
    weeklySetsPerMuscle: {
      beginner: [6, 10],
      intermediate: [10, 15],
      advanced: [12, 18],
    },
    recommendedFrequencyPerWeek: [3, 5],
    minInterSessionRecoveryHours: 48,
    maxWeeklyVolumeJumpPct: 18,
    allowHighImpactPlyometrics: false,
    progressionModel: 'Track both waist circumference and working lift progression over 6–12 week cycles.',
    cardioGuideline: '2×25 min steady-state aerobic movement + 7,500–9,000 daily steps.',
    evidenceRefIds: ['schoenfeld_volume_2017', 'issn_protein_2017'],
  },
};

export function resolveGoalProgrammingSpec(
  goal: string | undefined,
  age?: number | null,
): GoalProgrammingSpec {
  const key = (goal && goal in GOAL_PROGRAMMING_SPECS ? goal : 'general_fitness') as Goal;
  const spec = GOAL_PROGRAMMING_SPECS[key];
  // If user is 62+ and chose general_fitness or fat_loss, blend in healthy_ageing recovery protections cleanly
  if (typeof age === 'number' && age >= 62 && key !== 'healthy_ageing') {
    return {
      ...spec,
      minInterSessionRecoveryHours: 72,
      maxWeeklyVolumeJumpPct: Math.min(spec.maxWeeklyVolumeJumpPct, 12),
      allowHighImpactPlyometrics: false,
      rpeRange: 'RPE 6–7.5 (Joint-Safe Healthy Ageing Cap)',
    };
  }
  return spec;
}

export function getWeeklySetBounds(
  spec: GoalProgrammingSpec,
  level: FitnessLevel,
  age?: number | null,
): [number, number] {
  const base = spec.weeklySetsPerMuscle[level] ?? spec.weeklySetsPerMuscle.intermediate;
  if (typeof age === 'number' && age >= 65) {
    return [Math.max(4, base[0] - 2), Math.min(12, base[1])];
  }
  return base;
}

const MUSCLE_KEYWORDS: Record<AnatomicalMuscleId, string[]> = {
  chest: ['chest', 'pec', 'push-up', 'bench'],
  shoulders: ['shoulder', 'delt', 'overhead press', 'pike'],
  back: ['back', 'lat', 'row', 'pull-up', 'pull up', 'erector', 'superman'],
  arms: ['bicep', 'tricep', 'arm', 'curl', 'dip'],
  core: ['core', 'ab', 'oblique', 'plank', 'dead bug', 'leg raise', 'twist'],
  glutes: ['glute', 'bridge', 'hip', 'rdl', 'deadlift', 'lunge', 'split squat', 'swing'],
  legs: ['quad', 'hamstring', 'leg', 'squat', 'lunge', 'calf', 'rdl', 'split squat'],
};

export function inferAnatomicalMusclesFromNames(
  exerciseNames: string[],
  muscleGroups: string[] = [],
): AnatomicalMuscleId[] {
  const haystack = [...exerciseNames, ...muscleGroups].join(' ').toLowerCase();
  const matched = new Set<AnatomicalMuscleId>();
  (Object.keys(MUSCLE_KEYWORDS) as AnatomicalMuscleId[]).forEach(muscle => {
    if (MUSCLE_KEYWORDS[muscle].some(kw => haystack.includes(kw))) {
      matched.add(muscle);
    }
  });
  return Array.from(matched);
}

/**
 * Checks workoutLogs within the last `recoveryHours` to identify muscles still recovering.
 */
export function detectRecentlyTrainedMuscles(
  recentLogs: WorkoutLog[],
  recoveryHoursRequired: number,
  nowMs = Date.now(),
): {
  fatiguedMuscles: AnatomicalMuscleId[];
  lastTrainedHoursAgo: Partial<Record<AnatomicalMuscleId, number>>;
} {
  const lastTrainedHoursAgo: Partial<Record<AnatomicalMuscleId, number>> = {};
  const fatigued = new Set<AnatomicalMuscleId>();

  for (const log of recentLogs) {
    const completedMs = new Date(log.completed_at).getTime();
    if (!Number.isFinite(completedMs)) continue;
    const hoursAgo = (nowMs - completedMs) / 3600000;
    if (hoursAgo < 0 || hoursAgo > recoveryHoursRequired) continue;

    const exList = Array.isArray(log.completed_exercises)
      ? log.completed_exercises.map(item =>
          typeof item === 'string' ? item : String(item?.name ?? ''),
        )
      : [];
    const muscles = inferAnatomicalMusclesFromNames([log.workout_name ?? '', ...exList]);
    for (const m of muscles) {
      const prev = lastTrainedHoursAgo[m];
      if (prev === undefined || hoursAgo < prev) {
        lastTrainedHoursAgo[m] = Math.round(hoursAgo);
      }
      if (hoursAgo < recoveryHoursRequired) {
        fatigued.add(m);
      }
    }
  }

  return {
    fatiguedMuscles: Array.from(fatigued),
    lastTrainedHoursAgo,
  };
}

export function estimatePriorWeekTotalSets(recentLogs: WorkoutLog[], nowMs = Date.now()): number {
  const cutoff = nowMs - 7 * 86400000;
  const weekLogs = recentLogs.filter(l => {
    const t = new Date(l.completed_at).getTime();
    return Number.isFinite(t) && t >= cutoff && t <= nowMs;
  });
  return weekLogs.reduce((sum, l) => {
    const exCount = Array.isArray(l.completed_exercises) ? l.completed_exercises.length : 4;
    return sum + Math.max(3, exCount) * 3;
  }, 0);
}
