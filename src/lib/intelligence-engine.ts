import type {
  CoachMemory,
  NutritionLog,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  Workout,
  WorkoutLog,
} from '@/types/database';
import { FOODS, type Food, type MealSlot } from '@/lib/food-catalog';
import { build30DayRestingHrSeries, type WearableMetric } from '@/lib/health-connect';
import { completedMacros, isFoodAllowed } from '@/lib/nutrition-data';
import { evaluateSafetyScreening, normalizeSafetyScreening } from '@/lib/safety-screening';
import { validateAndRemediateWorkoutPlan } from '@/lib/validation-engine';
import { computeRecoveryScore, getAdaptiveDifficulty, scoreWorkoutForProfile } from '@/lib/workout-utils';
import type { SafetyScreeningProfile } from '@/types/safety';

/* -------------------------------------------------------------------------- */
/* 1. AI GOAL PREDICTOR                                                       */
/* -------------------------------------------------------------------------- */

export interface GoalPredictionResult {
  currentWeightKg: number;
  targetWeightKg: number;
  remainingKg: number;
  weeklyRateKg: number;
  estimatedWeeks: number;
  estimatedWeeksMin: number;
  estimatedWeeksMax: number;
  projectedDateLabel: string;
  confidenceLabel: string;
  rationale: string;
  hasHistoricalTrend: boolean;
}

export function computeGoalPrediction(
  profile: Profile,
  progressEntries: ProgressEntry[],
  workoutLogs: WorkoutLog[],
  nutritionLog: NutritionLog,
  simulatedWorkoutsPerWeek: number,
  simulatedAdherencePct: number,
  safetyScreening: SafetyScreeningProfile | null = null,
): GoalPredictionResult {
  const currentWeight =
    progressEntries[progressEntries.length - 1]?.weight_kg ?? profile.weight_kg ?? 76;

  const screening = normalizeSafetyScreening(safetyScreening, profile.food_preferences ?? []);
  const safetyEval = evaluateSafetyScreening(screening, profile);

  const defaultDelta =
    safetyEval.blocksCalorieDeficit
      ? 0
      : profile.goal === 'fat_loss'
      ? -4.5
      : profile.goal === 'muscle_gain' || profile.goal === 'glute_leg_development'
      ? 3.0
      : profile.goal === 'body_recomposition'
      ? -1.5
      : 0;
  const targetWeight = Math.round((currentWeight + defaultDelta) * 10) / 10;
  const remainingKg = Math.round(Math.abs(targetWeight - currentWeight) * 10) / 10;

  const validWeights = progressEntries.filter(p => typeof p.weight_kg === 'number' && p.weight_kg !== null);
  let historicalWeeklyKg = 0;
  let hasHistoricalTrend = false;

  if (validWeights.length >= 2) {
    const first = validWeights[0];
    const last = validWeights[validWeights.length - 1];
    const days = Math.max(
      1,
      (new Date(last.created_at).getTime() - new Date(first.created_at).getTime()) / 86400000,
    );
    if (days >= 0.5) {
      hasHistoricalTrend = true;
      historicalWeeklyKg = (((last.weight_kg as number) - (first.weight_kg as number)) / days) * 7;
    }
  }

  const adherenceFactor = Math.max(0.4, Math.min(1.0, simulatedAdherencePct / 100));
  const trainingFactor = Math.max(0.5, Math.min(1.3, simulatedWorkoutsPerWeek / 4));

  const expectedDailyEnergyDelta = safetyEval.blocksCalorieDeficit
    ? 0
    : profile.goal === 'fat_loss'
    ? -450 * adherenceFactor * trainingFactor
    : profile.goal === 'muscle_gain' || profile.goal === 'glute_leg_development'
    ? 260 * adherenceFactor * trainingFactor
    : profile.goal === 'body_recomposition'
    ? -160 * adherenceFactor * trainingFactor
    : 0;

  let weeklyRateKg = Math.abs((expectedDailyEnergyDelta * 7) / 7700);
  if (!safetyEval.blocksCalorieDeficit && hasHistoricalTrend && Math.abs(historicalWeeklyKg) > 0.08 && Math.abs(historicalWeeklyKg) < 1.2) {
    weeklyRateKg = Math.max(0.18, weeklyRateKg * 0.65 + Math.abs(historicalWeeklyKg) * 0.35);
  }
  weeklyRateKg = safetyEval.blocksCalorieDeficit
    ? 0
    : Math.round(Math.min(0.85, Math.max(0.15, weeklyRateKg)) * 100) / 100;

  const estimatedWeeks =
    safetyEval.blocksCalorieDeficit || remainingKg <= 0.1
      ? 4
      : Math.max(4, Math.min(52, Math.ceil(remainingKg / Math.max(0.15, weeklyRateKg))));
  const estimatedWeeksMin = Math.max(3, Math.round(estimatedWeeks * 0.8));
  const estimatedWeeksMax = Math.min(60, Math.max(estimatedWeeksMin + 2, Math.round(estimatedWeeks * 1.28)));

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + estimatedWeeks * 7);
  const projectedDateLabel = targetDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const loggedCompleted = completedMacros(nutritionLog.meals);
  const proteinRatio =
    nutritionLog.protein_target_g > 0
      ? Math.round((loggedCompleted.protein_g / nutritionLog.protein_target_g) * 100)
      : 0;

  const confidenceLabel = safetyEval.blocksCalorieDeficit
    ? 'Clinical Supervision Paused'
    : validWeights.length >= 3 && workoutLogs.length >= 3
    ? 'High Confidence Range (±20%)'
    : validWeights.length >= 2
    ? 'Moderate Confidence Range (±25%)'
    : 'Baseline Uncertainty Range';

  const rationale = safetyEval.blocksCalorieDeficit
    ? 'Weight-loss calorie deficits are paused while clinical screening flags require medical or registered dietitian clearance.'
    : profile.goal === 'fat_loss'
    ? `At ${simulatedWorkoutsPerWeek} sessions/wk and ${simulatedAdherencePct}% consistency (${proteinRatio}% protein logged today), typical safe pace is ${weeklyRateKg} kg/wk (${estimatedWeeksMin}–${estimatedWeeksMax} wks uncertainty range).`
    : profile.goal === 'muscle_gain' || profile.goal === 'glute_leg_development'
    ? `Combining ${simulatedWorkoutsPerWeek} hypertrophy sessions/wk with controlled lean intake tracks near +${weeklyRateKg} kg/wk (${estimatedWeeksMin}–${estimatedWeeksMax} wks range).`
    : profile.goal === 'healthy_ageing'
    ? `Focused on bone density, balance, strength retention, and joint mobility across ${simulatedWorkoutsPerWeek} low-impact sessions/wk.`
    : `Maintaining ${simulatedWorkoutsPerWeek} sessions/wk steadily improves work capacity and body composition (${estimatedWeeksMin}–${estimatedWeeksMax} wk adaptation horizon).`;

  return {
    currentWeightKg: Math.round(currentWeight * 10) / 10,
    targetWeightKg: targetWeight,
    remainingKg,
    weeklyRateKg,
    estimatedWeeks,
    estimatedWeeksMin,
    estimatedWeeksMax,
    projectedDateLabel,
    confidenceLabel,
    rationale,
    hasHistoricalTrend,
  };
}

/* -------------------------------------------------------------------------- */
/* 2. RECOVERY INTELLIGENCE                                                   */
/* -------------------------------------------------------------------------- */

export interface RecoveryIntelligenceReport {
  overallScore: number;
  cnsStatus: 'Peak' | 'Balanced' | 'Fatigued';
  acuteStrainMinutes7d: number;
  recommendedIntensityMultiplier: number;
  prescriptionTitle: string;
  prescriptionSummary: string;
  protocolSteps: string[];
  recommendedMobilityTitle: string;
}

export function buildRecoveryIntelligence(
  profile: Profile,
  latestRecovery: RecoveryCheckin | null,
  workoutLogs: WorkoutLog[],
  wearableMetrics: WearableMetric[] = [],
): RecoveryIntelligenceReport {
  const baseScore = latestRecovery ? latestRecovery.recovery_score || computeRecoveryScore(latestRecovery) : 72;
  const cutoff = Date.now() - 7 * 86400000;
  const recent7d = workoutLogs.filter(l => new Date(l.completed_at).getTime() >= cutoff);
  const acuteStrainMinutes7d = recent7d.reduce((acc, l) => acc + (l.duration_min ?? 30), 0);
  const lastFeedback = workoutLogs[0]?.difficulty_feedback ?? null;

  const hrSeries = build30DayRestingHrSeries(wearableMetrics);
  const rhrDelta =
    hrSeries.latestRestingHr !== null &&
    hrSeries.averageRestingHr !== null &&
    hrSeries.syncedHrDays >= 3
      ? Math.round((hrSeries.latestRestingHr - hrSeries.averageRestingHr) * 10) / 10
      : null;

  let adjusted = baseScore;
  if (lastFeedback === 'very_hard') adjusted -= 8;
  else if (lastFeedback === 'hard') adjusted -= 3;
  if (profile.sleep_duration === '<6' || profile.sleep_duration === '5-6') adjusted -= 6;
  if (rhrDelta !== null && rhrDelta >= 6) adjusted -= 12;
  else if (rhrDelta !== null && rhrDelta >= 3.5) adjusted -= 6;
  const overallScore = Math.max(15, Math.min(100, adjusted));

  const cnsStatus: 'Peak' | 'Balanced' | 'Fatigued' =
    overallScore >= 78 ? 'Peak' : overallScore >= 54 ? 'Balanced' : 'Fatigued';

  const recommendedIntensityMultiplier =
    cnsStatus === 'Peak' ? 1.05 : cnsStatus === 'Balanced' ? 1.0 : 0.72;

  const prescriptionTitle =
    cnsStatus === 'Peak'
      ? 'Green Light · Progressive Overload Window'
      : cnsStatus === 'Balanced'
      ? 'Amber Light · Controlled Technical Volume'
      : 'Red Zone · Parasympathetic Deload & Mobility';

  const rhrNote =
    rhrDelta !== null && rhrDelta >= 3.5
      ? ` Synced resting HR (${hrSeries.latestRestingHr} bpm, +${rhrDelta} vs 30d avg) signals added systemic strain.`
      : hrSeries.latestRestingHr !== null
      ? ` Synced resting HR sits cleanly at ${hrSeries.latestRestingHr} bpm.`
      : '';

  const prescriptionSummary =
    (cnsStatus === 'Peak'
      ? 'Sleep and soreness metrics confirm strong autonomic recovery. Ideal day for compound top sets.'
      : cnsStatus === 'Balanced'
      ? 'Moderate nervous system load detected. Hold RPE around 7.5–8 and prioritize controlled eccentric reps.'
      : 'Elevated fatigue or soreness signals. Drop working sets by ~25% and insert thoracic + hip decompression.') + rhrNote;

  const protocolSteps =
    cnsStatus === 'Peak'
      ? [
          'Perform 2 crisp ramp-up sets before top working weights.',
          'Keep 90s rest between heavy compound pairs to maximize force output.',
          'Hit post-workout electrolytes + 30g fast-digesting protein within 45 min.',
        ]
      : cnsStatus === 'Balanced'
      ? [
          'Open with 4 minutes of World’s Greatest Stretch + scapular wall slides.',
          'Cap compound sets 2 reps short of technical failure.',
          'Aim for 500 ml extra water and magnesium-rich whole foods at dinner.',
        ]
      : [
          'Replace heavy axial lifts with low-impact Rescue Express or mobility flow.',
          'Run 4 minutes of box breathing (4s inhale · 4s hold · 6s exhale) to drop cortisol.',
          'Protect tonight’s sleep window (7.5h+) before returning to high intensity.',
        ];

  return {
    overallScore,
    cnsStatus,
    acuteStrainMinutes7d,
    recommendedIntensityMultiplier,
    prescriptionTitle,
    prescriptionSummary,
    protocolSteps,
    recommendedMobilityTitle:
      cnsStatus === 'Fatigued' ? 'Full Spine & Hip Decompression (8 min)' : 'Dynamic Athletic Prep (5 min)',
  };
}

/* -------------------------------------------------------------------------- */
/* 3. ADAPTIVE WORKOUT ENGINE                                                 */
/* -------------------------------------------------------------------------- */

export interface AdaptivePlanAdjustment {
  mode: 'overload' | 'consolidate' | 'deload';
  modeLabel: string;
  summary: string;
  setAdjustmentLabel: string;
  restAdjustmentSec: number;
  adaptedWorkouts: {
    base: Workout;
    adapted: Workout;
    matchScore: number;
    appliedNote: string;
  }[];
}

export function computeAdaptiveEngine(
  workouts: Workout[],
  profile: Profile,
  workoutLogs: WorkoutLog[],
  latestRecovery: RecoveryCheckin | null,
  memories: CoachMemory[],
  safetyScreening: SafetyScreeningProfile | null = null,
  wearableMetrics: WearableMetric[] = [],
): AdaptivePlanAdjustment {
  const recoveryReport = buildRecoveryIntelligence(profile, latestRecovery, workoutLogs, wearableMetrics);
  const lastFeedback = workoutLogs[0]?.difficulty_feedback ?? 'good';
  const lastCompletion = workoutLogs[0]?.completion_pct ?? 100;
  const disliked =
    (memories.find(m => m.memory_key === 'disliked_exercises')?.memory_value as string[] | undefined) ?? [];

  let mode: 'overload' | 'consolidate' | 'deload' = 'consolidate';
  if (recoveryReport.cnsStatus === 'Fatigued' || lastFeedback === 'very_hard' || lastCompletion < 60) {
    mode = 'deload';
  } else if (recoveryReport.cnsStatus === 'Peak' && (lastFeedback === 'easy' || lastFeedback === 'good')) {
    mode = 'overload';
  }

  const modeLabel =
    mode === 'overload'
      ? 'Progressive Overload (+Vol / Tempo)'
      : mode === 'deload'
      ? 'Recovery Deload (-25% Sets / +Rest)'
      : 'Target Consolidation (Steady Form)';

  const setAdjustmentLabel =
    mode === 'overload' ? '+1 working set on primary lifts' : mode === 'deload' ? '-1 set & joint-safe tempo' : 'Matched baseline sets';
  const restAdjustmentSec = mode === 'deload' ? 15 : 0;

  const summary =
    mode === 'overload'
      ? `Aria detected ${recoveryReport.overallScore}% readiness and solid completion on recent sessions. Adding an extra top set and holding crisp rest intervals.`
      : mode === 'deload'
      ? `Scaling session load down based on ${recoveryReport.overallScore}% readiness / ${lastFeedback.replace('_', ' ')} feedback so you stay consistent without burnout.`
      : `Maintaining structured progression aligned to your ${profile.goal.replace(/_/g, ' ')} profile and ${profile.training_location} equipment.`;

  const regular = workouts
    .filter(w => !w.is_rescue)
    .map(w => {
      const adaptedDifficulty = getAdaptiveDifficulty(workoutLogs, w.difficulty);
      const adaptedExercises = w.exercises
        .filter(ex => !disliked.some(d => ex.name.toLowerCase().includes(d.toLowerCase())))
        .map((ex, idx) => {
          const nextSets =
            mode === 'overload' && idx < 2
              ? Math.min(5, ex.sets + 1)
              : mode === 'deload'
              ? Math.max(2, ex.sets - 1)
              : ex.sets;
          return { ...ex, sets: nextSets };
        });

      const candidate: Workout = {
        ...w,
        difficulty: adaptedDifficulty,
        exercises: adaptedExercises.length > 0 ? adaptedExercises : w.exercises,
      };
      const validated = validateAndRemediateWorkoutPlan({
        workout: candidate,
        profile,
        recentLogs: workoutLogs,
        recovery: latestRecovery,
        safetyScreening,
      });
      const matchScore = scoreWorkoutForProfile(w, profile);
      const filteredCount = w.exercises.length - candidate.exercises.length;
      const safetyNote =
        validated.report.remediationsApplied.length > 0
          ? `Safety audit: ${validated.report.remediationsApplied[0]}`
          : '';
      const appliedNote = safetyNote
        ? safetyNote
        : filteredCount > 0
        ? `${filteredCount} disliked movement skipped · ${setAdjustmentLabel}`
        : setAdjustmentLabel;

      return { base: w, adapted: validated.workout, matchScore, appliedNote };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  return {
    mode,
    modeLabel,
    summary,
    setAdjustmentLabel,
    restAdjustmentSec,
    adaptedWorkouts: regular,
  };
}

/* -------------------------------------------------------------------------- */
/* 4. BUDGET NUTRITION AI (AFFORDABLE INDIAN MEALS)                           */
/* -------------------------------------------------------------------------- */

const INR_PER_SERVING_BY_CATEGORY: Record<string, number> = {
  indian_breakfast: 42,
  indian_meals: 78,
  western_breakfast: 65,
  high_protein_salads: 120,
  healthy_dinners: 135,
  protein_shakes: 68,
  fruits_smoothies: 55,
  nuts_dry_fruits: 38,
  wraps_snacks: 72,
};

const INR_OVERRIDE_BY_ID: Record<string, number> = {
  'moong-dal-chilla': 32,
  'poha-peanuts': 28,
  'idli-sambar': 34,
  'oats-upma': 30,
  'besan-chilla': 28,
  'paneer-bhurji-roti': 68,
  'egg-white-bhurji': 44,
  'whole-egg-omelette': 42,
  'dal-chawal-bowl': 48,
  'rajma-chawal': 52,
  'chole-brown-rice': 54,
  'soya-chunks-curry': 38,
  'sprout-chaat': 25,
  'roasted-chana-peanuts': 22,
  'dahi-chia-bowl': 36,
  'banana-peanut-shake': 42,
  'whey-shake': 78,
  'chicken-tikka-bowl': 115,
  'chicken-biryani-lean': 125,
};

export interface BudgetFoodPick {
  food: Food;
  costInr: number;
  proteinPerRupee: number;
}

export function getFoodCostInr(food: Food): number {
  return INR_OVERRIDE_BY_ID[food.id] ?? INR_PER_SERVING_BY_CATEGORY[food.category] ?? 65;
}

export function getBudgetFoodRecommendations(
  profile: Profile,
  dailyBudgetInr: number,
  slotFilter: MealSlot | 'all' = 'all',
  allergens: string[] = [],
): {
  picks: BudgetFoodPick[];
  suggestedDayPlan: { slot: MealSlot; pick: BudgetFoodPick }[];
  totalDayCostInr: number;
  totalDayProteinG: number;
  totalDayCalories: number;
} {
  const combinedExclusions = [...(profile.food_preferences ?? []), ...allergens];
  const allowed = FOODS.filter(
    f =>
      isFoodAllowed(f, profile.dietary_preference, combinedExclusions) &&
      (slotFilter === 'all' || f.slots.includes(slotFilter)),
  );

  const enriched: BudgetFoodPick[] = allowed
    .map(food => {
      const costInr = getFoodCostInr(food);
      return {
        food,
        costInr,
        proteinPerRupee: Math.round((food.protein_g / Math.max(1, costInr)) * 100) / 100,
      };
    })
    .sort((a, b) => b.proteinPerRupee - a.proteinPerRupee);

  const pickFor = (slot: MealSlot, maxSlotBudget: number, usedIds: Set<string>): BudgetFoodPick | null => {
    const candidates = allowed
      .filter(f => f.slots.includes(slot) && !usedIds.has(f.id))
      .map(food => {
        const costInr = getFoodCostInr(food);
        return {
          food,
          costInr,
          proteinPerRupee: Math.round((food.protein_g / Math.max(1, costInr)) * 100) / 100,
        };
      })
      .sort((a, b) => {
        const aUnder = a.costInr <= maxSlotBudget ? 1 : 0;
        const bUnder = b.costInr <= maxSlotBudget ? 1 : 0;
        if (aUnder !== bUnder) return bUnder - aUnder;
        return b.proteinPerRupee - a.proteinPerRupee;
      });
    const best = candidates[0] ?? null;
    if (best) usedIds.add(best.food.id);
    return best;
  };

  const used = new Set<string>();
  const slots: { slot: MealSlot; share: number }[] = [
    { slot: 'breakfast', share: 0.25 },
    { slot: 'lunch', share: 0.32 },
    { slot: 'snack', share: 0.16 },
    { slot: 'dinner', share: 0.27 },
  ];

  const suggestedDayPlan: { slot: MealSlot; pick: BudgetFoodPick }[] = [];
  for (const s of slots) {
    const pick = pickFor(s.slot, Math.round(dailyBudgetInr * s.share), used);
    if (pick) suggestedDayPlan.push({ slot: s.slot, pick });
  }

  const totalDayCostInr = suggestedDayPlan.reduce((sum, item) => sum + item.pick.costInr, 0);
  const totalDayProteinG = suggestedDayPlan.reduce((sum, item) => sum + item.pick.food.protein_g, 0);
  const totalDayCalories = suggestedDayPlan.reduce((sum, item) => sum + item.pick.food.calories, 0);

  return {
    picks: enriched,
    suggestedDayPlan,
    totalDayCostInr,
    totalDayProteinG,
    totalDayCalories,
  };
}

/* -------------------------------------------------------------------------- */
/* 5. GLOBAL FITNESS MISSIONS                                                 */
/* -------------------------------------------------------------------------- */

export interface FitnessMission {
  id: string;
  title: string;
  category: string;
  description: string;
  target: number;
  unit: string;
  current: number;
  rewardTitle: string;
}

export function evaluateGlobalMissions(
  workoutLogs: WorkoutLog[],
  nutritionLog: NutritionLog,
  recoveryCheckins: RecoveryCheckin[],
): {
  missions: FitnessMission[];
  currentStreakDays: number;
  totalMinutesAllTime: number;
} {
  const uniqueDays = Array.from(new Set(workoutLogs.map(w => w.completed_at.slice(0, 10)))).sort();
  const totalMinutes = workoutLogs.reduce((acc, w) => acc + (w.duration_min ?? 30), 0);
  const completedMealsCount = nutritionLog.meals.filter(m => m.completed).length;

  const missions: FitnessMission[] = [
    {
      id: 'mission-consistency-7',
      title: 'Phoenix 4-Session Foundation',
      category: 'Training Streak',
      description: 'Log 4 structured training sessions inside your home or gym studio.',
      target: 4,
      unit: 'sessions',
      current: Math.min(4, workoutLogs.length),
      rewardTitle: 'Iron Consistency Emblem',
    },
    {
      id: 'mission-volume-150',
      title: '150-Minute Athletic Output',
      category: 'Global Endurance',
      description: 'Accumulate 150 active training minutes across strength, HIIT, or mobility.',
      target: 150,
      unit: 'min',
      current: Math.min(150, totalMinutes),
      rewardTitle: 'Metabolic Engine Crest',
    },
    {
      id: 'mission-hydration-2500',
      title: 'Electrolyte & Hydration Mastery',
      category: 'Daily Nutrition',
      description: 'Reach 2,500 ml daily water intake and log at least 3 balanced meals.',
      target: 2500,
      unit: 'ml',
      current: Math.min(2500, nutritionLog.water_consumed_ml),
      rewardTitle: 'Clean Fuel Specialist',
    },
    {
      id: 'mission-recovery-sync',
      title: 'Nervous System Check-In Trio',
      category: 'Recovery',
      description: `Complete 3 readiness check-ins (currently ${completedMealsCount} meals logged today).`,
      target: 3,
      unit: 'check-ins',
      current: Math.min(3, recoveryCheckins.length),
      rewardTitle: 'Recovery Architect',
    },
  ];

  return {
    missions,
    currentStreakDays: uniqueDays.length,
    totalMinutesAllTime: totalMinutes,
  };
}

/* -------------------------------------------------------------------------- */
/* 6. WEEKLY FITNESS TELEMETRY & GAMIFICATION SNAPSHOT                        */
/* -------------------------------------------------------------------------- */

export interface WeeklyTelemetrySnapshot {
  workoutsCompleted7d: number;
  activeDays7d: number;
  targetDaysPerWeek: number;
  totalMinutes7d: number;
  avgCompletionPct: number;
  lastFeedback: string | null;
  consistencyStreakDays: number;
  caloriesConsumedToday: number;
  caloriesTarget: number;
  proteinConsumedToday: number;
  proteinTarget: number;
  waterConsumedMl: number;
  waterTargetMl: number;
  recoveryScore: number | null;
  restDayRecommended: boolean;
  restDayReason: string;
}

export function computeWeeklyFitnessTelemetry(
  profile: Profile,
  workoutLogs: WorkoutLog[],
  nutritionLogsByDate: Record<string, NutritionLog>,
  todayNutrition: NutritionLog,
  recoveryHistory: RecoveryCheckin[],
): WeeklyTelemetrySnapshot {
  const cutoff = Date.now() - 7 * 86400000;
  const recent7d = workoutLogs.filter(w => new Date(w.completed_at).getTime() >= cutoff);
  const totalMinutes7d = recent7d.reduce((acc, w) => acc + (w.duration_min ?? 30), 0);
  const avgCompletionPct = recent7d.length
    ? Math.round(recent7d.reduce((acc, w) => acc + (w.completion_pct ?? 100), 0) / recent7d.length)
    : 0;
  const activeWorkoutDays = new Set(recent7d.map(w => w.completed_at.slice(0, 10)));

  const activeMealDays = new Set<string>();
  for (const [k, log] of Object.entries(nutritionLogsByDate)) {
    if (log?.meals?.some(m => m.completed)) activeMealDays.add(k);
  }
  const combinedActiveDays = new Set<string>([...activeWorkoutDays, ...activeMealDays]);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
  const cursor = new Date(today);
  if (!combinedActiveDays.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  const toKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  while (combinedActiveDays.has(toKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const latestRec = recoveryHistory[0] ?? null;
  const recoveryScore = latestRec
    ? latestRec.recovery_score || computeRecoveryScore(latestRec)
    : null;
  const lastFeedback = workoutLogs[0]?.difficulty_feedback ?? null;
  const restDayRecommended =
    (recoveryScore !== null && recoveryScore < 55) ||
    lastFeedback === 'very_hard' ||
    recent7d.length >= Math.max(5, (profile.training_days_per_week || 4) + 1);

  const restDayReason =
    recoveryScore !== null && recoveryScore < 55
      ? `Recovery score dropped to ${recoveryScore}% — schedule active mobility & sleep restoration today.`
      : lastFeedback === 'very_hard'
      ? 'Last session rated very hard — lower CNS load or take an active recovery walk today.'
      : recent7d.length >= Math.max(5, (profile.training_days_per_week || 4) + 1)
      ? `Completed ${recent7d.length} sessions in 7 days — schedule a deliberate rest day to supercompensate.`
      : 'Readiness signals support scheduled training with proper warm-up & hydration.';

  const consumedToday = completedMacros(todayNutrition.meals);

  return {
    workoutsCompleted7d: recent7d.length,
    activeDays7d: activeWorkoutDays.size,
    targetDaysPerWeek: profile.training_days_per_week || 4,
    totalMinutes7d,
    avgCompletionPct,
    lastFeedback,
    consistencyStreakDays: streak,
    caloriesConsumedToday: Math.round(consumedToday.calories),
    caloriesTarget: todayNutrition.calories_target,
    proteinConsumedToday: Math.round(consumedToday.protein_g),
    proteinTarget: todayNutrition.protein_target_g,
    waterConsumedMl: todayNutrition.water_consumed_ml,
    waterTargetMl: todayNutrition.water_target_ml,
    recoveryScore,
    restDayRecommended,
    restDayReason,
  };
}

