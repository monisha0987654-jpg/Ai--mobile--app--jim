import type {
  NutritionLog,
  Profile,
  ProgressEntry,
  WorkoutLog,
} from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';
import { completedMacros } from '@/lib/nutrition-data';
import { computeUnifiedNutritionTargets } from '@/lib/nutrition-targets';
import {
  evaluateSafetyScreening,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';

export type BioFeedbackStrategy = 'kcal' | 'steps' | 'none';
export type BioFeedbackStatus = 'stall_detected' | 'on_track' | 'monitoring';

export interface BioFeedbackReport {
  status: BioFeedbackStatus;
  stallDetected: boolean;
  hasEnoughData: boolean;
  isFatLossGoal: boolean;
  activeStrategy: BioFeedbackStrategy;
  canReduceCalories: boolean;
  priorWeekAvgKg: number | null;
  prevWeekAvgKg: number | null;
  currentWeekAvgKg: number | null;
  week1DeltaKg: number | null;
  week2DeltaKg: number | null;
  twoWeekNetDeltaKg: number | null;
  adherencePct: number;
  workoutAdherencePct: number;
  nutritionAdherencePct: number;
  baseCaloriesTarget: number;
  adjustedCaloriesTarget: number;
  kcalAdjustment: number;
  carbReductionG: number;
  fatReductionG: number;
  proteinPreservedG: number;
  baseCarbsG: number;
  baseFatG: number;
  adjustedCarbsG: number;
  adjustedFatG: number;
  baseStepTarget: number;
  adjustedStepTarget: number;
  stepAdjustment: number;
  effectiveCaloriesTarget: number;
  effectiveStepTarget: number;
  trainerNoteTitle: string;
  trainerNoteBody: string;
  weeksLoggedCount: number;
}

function parseDateMs(dateStr: string): number {
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (y && m && d) {
    return new Date(y, m - 1, d, 12, 0, 0).getTime();
  }
  return new Date(dateStr).getTime();
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const total = nums.reduce((acc, n) => acc + n, 0);
  return Math.round((total / nums.length) * 100) / 100;
}

export function computeProfileBaseTargets(
  profile: Profile,
  safetyScreening?: SafetyScreeningProfile | null,
): {
  calories: number;
  proteinG: number;
} {
  const unified = computeUnifiedNutritionTargets({
    profile,
    safetyScreening,
  });
  return {
    calories: unified.caloriesTarget,
    proteinG: unified.proteinTargetG,
  };
}

export function evaluateBioFeedbackLoop(params: {
  profile: Profile;
  progressEntries: ProgressEntry[];
  nutritionLogsByDate: Record<string, NutritionLog>;
  workoutLogs: WorkoutLog[];
  safetyEvaluation?: SafetyScreeningEvaluation | null;
  safetyScreening?: SafetyScreeningProfile | null;
  activeStrategy?: BioFeedbackStrategy;
  appliedDate?: string | null;
}): BioFeedbackReport {
  const {
    profile,
    progressEntries,
    nutritionLogsByDate,
    workoutLogs,
    safetyEvaluation = null,
    safetyScreening = null,
    activeStrategy = 'none',
  } = params;

  const normalizedScreening = normalizeSafetyScreening(
    safetyScreening,
    profile.food_preferences ?? [],
  );
  const resolvedSafetyEval =
    safetyEvaluation ?? evaluateSafetyScreening(normalizedScreening, profile, []);
  const unified = computeUnifiedNutritionTargets({
    profile,
    safetyScreening: normalizedScreening,
    safetyEvaluation: resolvedSafetyEval,
  });
  const baseTargets = {
    calories: unified.caloriesTarget,
    proteinG: unified.proteinTargetG,
  };
  const proteinPreservedG = baseTargets.proteinG;
  const minSafeKcal = unified.sex === 'female' ? 1200 : 1500;
  const blocksDeficit = Boolean(
    resolvedSafetyEval.blocksCalorieDeficit ||
      resolvedSafetyEval.underweightBmi ||
      unified.age < 18,
  );
  const canReduceCalories = !blocksDeficit && baseTargets.calories - 120 >= minSafeKcal;

  const adjustedCaloriesTarget = canReduceCalories
    ? Math.max(minSafeKcal, baseTargets.calories - 120)
    : baseTargets.calories;
  const kcalAdjustment = adjustedCaloriesTarget - baseTargets.calories;

  // On ketogenic plans preserve carb limit and take energy adjustment strictly from fat; otherwise 60/40 carbs/fat
  const absReduction = Math.abs(kcalAdjustment);
  const carbReductionG =
    absReduction > 0 && !unified.isKeto ? Math.round((absReduction * 0.6) / 4) : 0;
  const fatReductionG =
    absReduction > 0
      ? Math.round((absReduction * (unified.isKeto ? 1 : 0.4)) / 9)
      : 0;
  const baseCarbsG = unified.carbsTargetG;
  const baseFatG = unified.fatTargetG;
  const adjustedCarbsG = Math.max(0, baseCarbsG - carbReductionG);
  const adjustedFatG = Math.max(35, baseFatG - fatReductionG);

  const baseStepTarget = 8000;
  const stepAdjustment = 1500;
  const adjustedStepTarget = baseStepTarget + stepAdjustment;

  const isFatLossGoal =
    profile.goal === 'fat_loss' ||
    profile.goal === 'body_recomposition' ||
    profile.goal === 'general_fitness';

  // 1. Analyze 7-day rolling / weekly weight averages across 2 consecutive weeks
  const validWeights = [...progressEntries]
    .filter((e): e is ProgressEntry & { weight_kg: number } => typeof e.weight_kg === 'number' && e.weight_kg > 20)
    .map(e => ({
      weight: e.weight_kg,
      ms: parseDateMs(e.entry_date || e.created_at),
      date: (e.entry_date || e.created_at).slice(0, 10),
    }))
    .sort((a, b) => a.ms - b.ms);

  let priorWeekAvgKg: number | null = null;
  let prevWeekAvgKg: number | null = null;
  let currentWeekAvgKg: number | null = null;
  let weeksLoggedCount = 0;

  if (validWeights.length >= 2) {
    const anchorMs = validWeights[validWeights.length - 1].ms;
    const dayMs = 86400000;

    const currentBucket = validWeights.filter(w => anchorMs - w.ms <= 6 * dayMs).map(w => w.weight);
    const prevBucket = validWeights
      .filter(w => anchorMs - w.ms > 6 * dayMs && anchorMs - w.ms <= 13 * dayMs)
      .map(w => w.weight);
    const priorBucket = validWeights
      .filter(w => anchorMs - w.ms > 13 * dayMs && anchorMs - w.ms <= 22 * dayMs)
      .map(w => w.weight);

    currentWeekAvgKg = avg(currentBucket);
    prevWeekAvgKg = avg(prevBucket);
    priorWeekAvgKg = avg(priorBucket);

    // Support strictly weekly weigh-in cadence (e.g., 3+ checkpoints spanning >= 10 days)
    if (
      (priorWeekAvgKg === null || prevWeekAvgKg === null || currentWeekAvgKg === null) &&
      validWeights.length >= 3
    ) {
      const lastThree = validWeights.slice(-3);
      const spanDays = (lastThree[2].ms - lastThree[0].ms) / dayMs;
      if (spanDays >= 10) {
        priorWeekAvgKg = lastThree[0].weight;
        prevWeekAvgKg = lastThree[1].weight;
        currentWeekAvgKg = lastThree[2].weight;
      }
    }

    const totalSpanDays = (validWeights[validWeights.length - 1].ms - validWeights[0].ms) / dayMs;
    weeksLoggedCount = Math.max(
      validWeights.length >= 3 && totalSpanDays >= 10 ? 3 : validWeights.length >= 2 && totalSpanDays >= 5 ? 2 : 1,
      [priorWeekAvgKg, prevWeekAvgKg, currentWeekAvgKg].filter(v => v !== null).length,
    );
  } else {
    weeksLoggedCount = validWeights.length;
  }

  const week1DeltaKg =
    priorWeekAvgKg !== null && prevWeekAvgKg !== null
      ? Math.round((prevWeekAvgKg - priorWeekAvgKg) * 100) / 100
      : null;
  const week2DeltaKg =
    prevWeekAvgKg !== null && currentWeekAvgKg !== null
      ? Math.round((currentWeekAvgKg - prevWeekAvgKg) * 100) / 100
      : null;
  const twoWeekNetDeltaKg =
    priorWeekAvgKg !== null && currentWeekAvgKg !== null
      ? Math.round((currentWeekAvgKg - priorWeekAvgKg) * 100) / 100
      : null;

  const hasEnoughData = week1DeltaKg !== null && week2DeltaKg !== null;

  // 2. Compute genuine 14-day adherence from workoutLogs + nutritionLogsByDate
  const nowMs = Date.now();
  const cutoff14d = nowMs - 14 * 86400000;
  const workoutDays14d = new Set(
    workoutLogs
      .filter(l => new Date(l.completed_at).getTime() >= cutoff14d)
      .map(l => l.completed_at.slice(0, 10)),
  ).size;
  const expectedWorkouts14d = Math.max(2, (profile.training_days_per_week || 4) * 2);
  const workoutAdherencePct = Math.min(
    100,
    Math.round((workoutDays14d / expectedWorkouts14d) * 100),
  );

  const nutEntries14d = Object.entries(nutritionLogsByDate).filter(([dateKey]) => {
    const ms = parseDateMs(dateKey);
    return ms >= cutoff14d && ms <= nowMs + 86400000;
  });

  const activeNutDays = nutEntries14d.filter(([, log]) => {
    const cals = completedMacros(log.meals).calories;
    return cals > 0 || log.meals.some(m => m.completed);
  });

  let onTargetNutDays = 0;
  for (const [, log] of activeNutDays) {
    const macros = completedMacros(log.meals);
    const calRatio = macros.calories / Math.max(1, log.calories_target);
    const proRatio = macros.protein_g / Math.max(1, log.protein_target_g);
    if ((calRatio >= 0.65 && calRatio <= 1.15) || proRatio >= 0.75) {
      onTargetNutDays += 1;
    }
  }

  const nutritionAdherencePct =
    activeNutDays.length > 0
      ? Math.min(100, Math.round((onTargetNutDays / Math.max(activeNutDays.length, 4)) * 100))
      : 0;

  const adherencePct =
    activeNutDays.length > 0
      ? Math.round(nutritionAdherencePct * 0.55 + workoutAdherencePct * 0.45)
      : workoutAdherencePct;

  // 3. Evaluate 2-consecutive-week fat-loss plateau despite >80% adherence
  // Fat loss stalled = loss slower than 0.15 kg/week across two consecutive 7-day periods
  const week1Stalled = week1DeltaKg !== null && week1DeltaKg > -0.15;
  const week2Stalled = week2DeltaKg !== null && week2DeltaKg > -0.15;
  const stallDetected = Boolean(
    !blocksDeficit && isFatLossGoal && hasEnoughData && week1Stalled && week2Stalled && adherencePct > 80,
  );

  const resolvedStrategy: BioFeedbackStrategy = blocksDeficit
    ? 'none'
    : activeStrategy === 'kcal' && canReduceCalories
    ? 'kcal'
    : activeStrategy === 'steps'
    ? 'steps'
    : activeStrategy === 'kcal' && !canReduceCalories
    ? 'steps'
    : 'none';

  const effectiveCaloriesTarget =
    resolvedStrategy === 'kcal' ? adjustedCaloriesTarget : baseTargets.calories;
  const effectiveStepTarget =
    resolvedStrategy === 'steps' ? adjustedStepTarget : baseStepTarget;

  let status: BioFeedbackStatus = 'monitoring';
  let trainerNoteTitle = '7-Day Adaptive Bio-Feedback Loop · Baseline Monitoring';
  let trainerNoteBody =
    'Log weekly morning weigh-ins alongside workouts and meals. After 2 consecutive 7-day comparisons, this engine automatically checks adherence (>80%) against your 7-day rate of change before making any calorie or step adjustment.';

  if (stallDetected) {
    status = 'stall_detected';
    const deltaSign = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)} kg`;
    trainerNoteTitle = 'Trainer Adaptation Note · 2-Week Fat-Loss Plateau Detected';
    if (resolvedStrategy === 'kcal') {
      trainerNoteBody = `Your 7-day weight trend held flat for 2 consecutive weeks (${deltaSign(
        week1DeltaKg ?? 0,
      )} then ${deltaSign(week2DeltaKg ?? 0)}, net ${deltaSign(
        twoWeekNetDeltaKg ?? 0,
      )}) despite ${adherencePct}% adherence. Rather than slashing aggressively, daily intake is safely adjusted by ${kcalAdjustment} kcal (to ${adjustedCaloriesTarget} kcal/day) taken strictly from carbs (-${carbReductionG}g) and fats (-${fatReductionG}g) while keeping protein high at ${proteinPreservedG}g/day to preserve lean muscle.`;
    } else if (resolvedStrategy === 'steps') {
      trainerNoteBody = `Your 7-day weight trend held flat for 2 consecutive weeks (${deltaSign(
        week1DeltaKg ?? 0,
      )} then ${deltaSign(week2DeltaKg ?? 0)}, net ${deltaSign(
        twoWeekNetDeltaKg ?? 0,
      )}) despite ${adherencePct}% adherence. Instead of reducing food further, your daily movement target is increased by +${stepAdjustment.toLocaleString()} steps (to ${adjustedStepTarget.toLocaleString()} steps/day) while keeping protein protected at ${proteinPreservedG}g/day to gently restore energy expenditure.`;
    } else {
      trainerNoteBody = `Your 7-day weight trend held flat for 2 consecutive weeks (${deltaSign(
        week1DeltaKg ?? 0,
      )} then ${deltaSign(
        week2DeltaKg ?? 0,
      )}) despite ${adherencePct}% adherence. Apply a safe -120 kcal adjustment (carbs/fats only, protein kept at ${proteinPreservedG}g) or add +1,500 daily steps to restart steady fat loss without fatigue.`;
    }
  } else if (hasEnoughData && isFatLossGoal) {
    status = 'on_track';
    const netText =
      twoWeekNetDeltaKg !== null
        ? `${twoWeekNetDeltaKg > 0 ? '+' : ''}${twoWeekNetDeltaKg.toFixed(1)} kg`
        : '0.0 kg';
    if (week2DeltaKg !== null && week2DeltaKg <= -0.15) {
      trainerNoteTitle = 'Trainer Adaptation Note · Fat Loss Moving On Target';
      trainerNoteBody = `Your latest 7-day weight trend is ${week2DeltaKg.toFixed(
        1,
      )} kg (${netText} over 2 weeks) with ${adherencePct}% adherence. No calorie cut or extra step increase is needed—stay steady on ${baseTargets.calories} kcal and ${proteinPreservedG}g protein/day.`;
    } else {
      trainerNoteTitle = 'Trainer Adaptation Note · Consistency Check First';
      trainerNoteBody = `2-week net weight change is ${netText} with ${adherencePct}% tracked adherence. Calorie or step adjustments trigger only when weight stalls for 2 consecutive weeks while adherence stays above 80%. Keep logging your workouts and daily meals.`;
    }
  } else if (hasEnoughData && !isFatLossGoal) {
    status = 'on_track';
    trainerNoteTitle = `Trainer Adaptation Note · ${profile.goal.replace(/_/g, ' ')} Trend`;
    trainerNoteBody = `Current 7-day trend is ${
      week2DeltaKg !== null ? `${week2DeltaKg > 0 ? '+' : ''}${week2DeltaKg.toFixed(1)} kg` : 'steady'
    } with ${adherencePct}% adherence. Calorie deficit plateau cuts are paused because your primary goal is ${profile.goal.replace(
      /_/g,
      ' ',
    )}.`;
  } else if (validWeights.length >= 1) {
    const remaining = Math.max(1, 3 - validWeights.length);
    trainerNoteBody = `You have ${validWeights.length} weight checkpoint${
      validWeights.length === 1 ? '' : 's'
    } logged (${adherencePct}% tracked adherence). Log ${remaining} more weekly weigh-in${
      remaining === 1 ? '' : 's'
    } across the next 2 weeks so the 7-day bio-feedback loop can compare 2 consecutive weeks automatically.`;
  }

  return {
    status,
    stallDetected,
    hasEnoughData,
    isFatLossGoal,
    activeStrategy: resolvedStrategy,
    canReduceCalories,
    priorWeekAvgKg,
    prevWeekAvgKg,
    currentWeekAvgKg,
    week1DeltaKg,
    week2DeltaKg,
    twoWeekNetDeltaKg,
    adherencePct,
    workoutAdherencePct,
    nutritionAdherencePct,
    baseCaloriesTarget: baseTargets.calories,
    adjustedCaloriesTarget,
    kcalAdjustment,
    carbReductionG,
    fatReductionG,
    proteinPreservedG,
    baseCarbsG,
    baseFatG,
    adjustedCarbsG,
    adjustedFatG,
    baseStepTarget,
    adjustedStepTarget,
    stepAdjustment,
    effectiveCaloriesTarget,
    effectiveStepTarget,
    trainerNoteTitle,
    trainerNoteBody,
    weeksLoggedCount,
  };
}
