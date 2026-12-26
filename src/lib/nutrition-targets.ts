import type { Profile } from '@/types/database';
import type {
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
  UncertaintyRange,
} from '@/types/safety';
import {
  evaluateSafetyScreening,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';

export const DEFAULT_WEIGHT_KG = 74;
export const DEFAULT_HEIGHT_CM = 174;
export const DEFAULT_AGE = 28;
export const DEFAULT_SEX = 'male';
export const DEFAULT_ACTIVITY = 'moderate';
export const DEFAULT_GOAL = 'body_recomposition';
export const DEFAULT_KETO_CARB_LIMIT_G = 50;
export const MIN_KETO_CARB_LIMIT_G = 20;
export const MAX_KETO_CARB_LIMIT_G = 50;

export function resolveKetoCarbLimitG(
  dietaryPreference: string,
  foodPreferences: string[] = [],
  explicitLimitG?: number | null,
): number | null {
  if (dietaryPreference !== 'keto') return null;

  if (typeof explicitLimitG === 'number' && Number.isFinite(explicitLimitG) && explicitLimitG > 0) {
    return Math.round(Math.min(MAX_KETO_CARB_LIMIT_G, Math.max(MIN_KETO_CARB_LIMIT_G, explicitLimitG)));
  }

  for (const pref of foodPreferences) {
    const clean = pref.toLowerCase().trim();
    const match = /^keto[-_\s:]*(\d{2})\s*g?$/.exec(clean);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.round(Math.min(MAX_KETO_CARB_LIMIT_G, Math.max(MIN_KETO_CARB_LIMIT_G, parsed)));
      }
    }
    if (clean === 'strict-keto' || clean === 'strict_keto') {
      return 30;
    }
  }

  return DEFAULT_KETO_CARB_LIMIT_G;
}

export function computeBmrMifflin(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: string,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function getActivityMultiplier(activity: string): number {
  const map: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  return map[activity] ?? 1.55;
}

/**
 * Prevents inflated protein prescriptions when BMI >= 30 by anchoring high-BMI protein calculations
 * cleanly toward an upper reference lean-adjusted weight bound.
 */
export function computeProteinTargetRange(
  weightKg: number,
  heightCm: number,
  age: number,
  goal: string,
  hasRenalRestriction = false,
  options?: { blocksHighProteinPrescription?: boolean },
): UncertaintyRange {
  const heightM = Math.max(1.2, heightCm / 100);
  const bmi = weightKg / (heightM * heightM);
  const referenceWeight =
    bmi > 30
      ? Math.round((25 * heightM * heightM + (weightKg - 25 * heightM * heightM) * 0.4) * 10) / 10
      : weightKg;

  if (hasRenalRestriction) {
    const min = Math.round(referenceWeight * 0.8);
    const max = Math.round(referenceWeight * 1.0);
    return {
      min,
      max,
      midpoint: Math.round((min + max) / 2),
      unit: 'g/day',
      note: 'Conservative renal-guarded protein band (0.8–1.0 g/kg) pending nephrologist/dietitian clearance.',
    };
  }

  if (options?.blocksHighProteinPrescription) {
    const min = Math.round(referenceWeight * 0.8);
    const max = Math.round(referenceWeight * 1.1);
    return {
      min,
      max,
      midpoint: Math.round((min + max) / 2),
      unit: 'g/day',
      note: 'Conservative baseline protein band (0.8–1.1 g/kg ref wt) until baseline health & renal screening is completed.',
    };
  }

  // Healthy Ageing / 60+: PROT-AGE sarcopenia-protective 1.2–1.5 g/kg
  if (goal === 'healthy_ageing' || age >= 60) {
    const min = Math.round(referenceWeight * 1.2);
    const max = Math.round(referenceWeight * 1.5);
    return {
      min,
      max,
      midpoint: Math.round((min + max) / 2),
      unit: 'g/day',
      note: 'PROT-AGE older-adult anabolic protection range (1.2–1.5 g/kg/day).',
    };
  }

  let lowMult = 1.3;
  let highMult = 1.6;
  if (goal === 'fat_loss' || goal === 'body_recomposition' || goal === 'glute_leg_development') {
    lowMult = 1.6;
    highMult = 2.1;
  } else if (goal === 'muscle_gain' || goal === 'strength' || goal === 'athletic_performance') {
    lowMult = 1.5;
    highMult = 2.0;
  }

  const min = Math.round(referenceWeight * lowMult);
  const max = Math.round(referenceWeight * highMult);
  return {
    min,
    max,
    midpoint: Math.round((min + max) / 2),
    unit: 'g/day',
    note: `ISSN active-adult protein adequacy range (${lowMult.toFixed(1)}–${highMult.toFixed(1)} g/kg ref wt).`,
  };
}

export function computeHydrationRange(
  weightKg: number,
  trainingDaysPerWeek = 4,
): UncertaintyRange {
  const sweatBuffer = trainingDaysPerWeek >= 4 ? 350 : 200;
  const min = Math.round(weightKg * 30);
  const max = Math.round(weightKg * 40 + sweatBuffer);
  return {
    min,
    max,
    midpoint: Math.round((min + max) / 2),
    unit: 'ml/day',
    note: '30–40 ml/kg baseline fluid plus sweat replacement on training days (EFSA/ACSM).',
  };
}

export function computeEerAndCalorieTargetRange(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: string;
  goal: string;
  activity: string;
  blocksCalorieDeficit: boolean;
}): {
  eerRange: UncertaintyRange;
  calorieTargetRange: UncertaintyRange;
  deficitsCapped: boolean;
  deficitCapReason: string | null;
} {
  const { weightKg, heightCm, age, sex, goal, activity, blocksCalorieDeficit } = params;
  const bmr = computeBmrMifflin(weightKg, heightCm, age, sex);
  const tdee = bmr * getActivityMultiplier(activity);

  const eerMin = Math.round(tdee * 0.88);
  const eerMax = Math.round(tdee * 1.12);
  const eerMid = Math.round(tdee);

  const heightM = heightCm > 100 ? heightCm / 100 : 0;
  const bmi = heightM > 0 && weightKg > 20 ? weightKg / (heightM * heightM) : null;
  const underweightBmi = bmi !== null && bmi < 18.5;
  const effectiveBlocksDeficit = blocksCalorieDeficit || age < 18 || underweightBmi;

  let targetMid = tdee;
  let deficitsCapped = false;
  let deficitCapReason: string | null = null;

  if (goal === 'fat_loss') {
    if (effectiveBlocksDeficit) {
      targetMid = tdee;
      deficitsCapped = true;
      deficitCapReason = underweightBmi
        ? 'Calorie deficit was automatically disabled because BMI is below 18.5; shifted to maintenance nourishment.'
        : 'Calorie deficit was automatically disabled due to active clinical, age, or baseline screening guardrails; shifted to maintenance guidance.';
    } else {
      const desiredDeficit = Math.min(500, Math.round(tdee * 0.18));
      const minSafeFloor = sex === 'male' ? 1500 : 1200;
      targetMid = Math.max(minSafeFloor, tdee - desiredDeficit);
      if (tdee - desiredDeficit < minSafeFloor) {
        deficitsCapped = true;
        deficitCapReason = `Raised calorie target to ${minSafeFloor} kcal safety floor (ICMR-NIN / clinical minimum adequacy).`;
      }
    }
  } else if (goal === 'muscle_gain' || goal === 'strength' || goal === 'glute_leg_development') {
    targetMid = tdee + (goal === 'muscle_gain' ? 280 : 220);
  } else if (goal === 'athletic_performance') {
    targetMid = tdee + 150;
  } else if (goal === 'body_recomposition') {
    if (effectiveBlocksDeficit) {
      targetMid = tdee;
      deficitsCapped = true;
      deficitCapReason = underweightBmi
        ? 'Recomposition calorie deficit disabled because BMI is below 18.5; holding maintenance energy.'
        : 'Recomposition calorie deficit disabled due to active clinical, age, or baseline screening guardrails.';
    } else {
      targetMid = tdee - Math.min(200, Math.round(tdee * 0.08));
    }
  }

  const floorGuard = sex === 'male' ? 1500 : 1200;
  const calMid = Math.round(Math.max(floorGuard, targetMid));
  const calMin = Math.round(Math.max(floorGuard, calMid * 0.91));
  const calMax = Math.round(calMid * 1.09);

  return {
    eerRange: {
      min: eerMin,
      max: eerMax,
      midpoint: eerMid,
      unit: 'kcal/day',
      note: 'Estimated Energy Requirement (Mifflin-St Jeor × activity) with ±12% individual metabolic variance.',
    },
    calorieTargetRange: {
      min: calMin,
      max: calMax,
      midpoint: calMid,
      unit: 'kcal/day',
      note: 'Target intake band (±9%); monitor 14-day weight & energy trends rather than chasing exact single-day numbers.',
    },
    deficitsCapped,
    deficitCapReason,
  };
}

export interface MacroSplitResult {
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number;
  carbsTargetRange: UncertaintyRange;
  fatTargetRange: UncertaintyRange;
  fiberTargetRange: UncertaintyRange;
  isKeto: boolean;
  ketoCarbLimitG: number | null;
}

/**
 * Single source of truth for daily carbohydrate, dietary fat, and fibre targets given a calorie & protein target.
 * Respects configured ketogenic daily carbohydrate limits instead of forcing generic 60/40 or >=100g carb splits.
 */
export function computeMacroSplitTargets(params: {
  caloriesTarget: number;
  proteinTargetG: number;
  dietaryPreference?: string;
  foodPreferences?: string[];
  ketoCarbLimitG?: number | null;
  proteinMinG?: number;
  proteinMaxG?: number;
}): MacroSplitResult {
  const {
    caloriesTarget,
    proteinTargetG: rawProteinG,
    dietaryPreference = 'balanced',
    foodPreferences = [],
    ketoCarbLimitG: explicitKetoLimitG,
    proteinMinG = 40,
    proteinMaxG = 400,
  } = params;

  const safeCal = Math.max(800, Math.round(caloriesTarget));
  const ketoLimit = resolveKetoCarbLimitG(dietaryPreference, foodPreferences, explicitKetoLimitG);

  const fiberMin = Math.max(25, Math.round((safeCal / 1000) * 14));
  const fiberMax = Math.max(fiberMin + 10, 40);
  const fiberTargetRange: UncertaintyRange = {
    min: fiberMin,
    max: fiberMax,
    midpoint: Math.round((fiberMin + fiberMax) / 2),
    unit: 'g/day',
    note: 'ICMR-NIN ~14g per 1,000 kcal (25–40g/day) dietary fibre guideline for gut & metabolic health.',
  };

  if (ketoLimit !== null) {
    // Ketogenic split: daily carbs strictly governed by configured keto ceiling,
    // protein held safely inside calorie budget, and remaining non-protein/non-carb calories allocated to fats.
    const carbsTargetG = Math.min(ketoLimit, Math.max(15, Math.round(ketoLimit * 0.8)));
    const minKetoFatG = Math.max(35, Math.round((safeCal * 0.45) / 9));
    const maxProteinByEnergy = Math.max(
      proteinMinG,
      Math.floor((safeCal - carbsTargetG * 4 - minKetoFatG * 9) / 4),
    );
    const proteinTargetG = Math.max(
      40,
      Math.min(proteinMaxG, maxProteinByEnergy, Math.round(rawProteinG)),
    );
    const remainingFatKcal = Math.max(35 * 9, safeCal - proteinTargetG * 4 - carbsTargetG * 4);
    const fatTargetG = Math.max(35, Math.round(remainingFatKcal / 9));
    const fatMin = Math.max(35, Math.round((safeCal - proteinTargetG * 4 - ketoLimit * 4) / 9));
    const fatMax = Math.max(fatMin + 5, Math.round((safeCal - proteinTargetG * 4 - 15 * 4) / 9));

    return {
      proteinTargetG,
      carbsTargetG,
      fatTargetG,
      fiberTargetG: fiberTargetRange.midpoint,
      carbsTargetRange: {
        min: 15,
        max: ketoLimit,
        midpoint: carbsTargetG,
        unit: 'g/day',
        note: `Ketogenic daily carbohydrate limit (≤${ketoLimit}g/day across all scaled meals).`,
      },
      fatTargetRange: {
        min: fatMin,
        max: fatMax,
        midpoint: fatTargetG,
        unit: 'g/day',
        note: 'Ketogenic dietary fat allocation filling remaining daily energy target.',
      },
      fiberTargetRange,
      isKeto: true,
      ketoCarbLimitG: ketoLimit,
    };
  }

  const proteinTargetG = Math.max(40, Math.round(rawProteinG));
  const fatMin = Math.max(35, Math.round((safeCal * 0.22) / 9));
  const fatMax = Math.max(fatMin + 4, Math.round((safeCal * 0.33) / 9));
  const fatMid = Math.round((fatMin + fatMax) / 2);
  const remainingForCarbs = Math.max(240, safeCal - proteinTargetG * 4 - fatMid * 9);
  const carbsMid = Math.round(remainingForCarbs / 4);

  return {
    proteinTargetG,
    carbsTargetG: carbsMid,
    fatTargetG: fatMid,
    fiberTargetG: fiberTargetRange.midpoint,
    carbsTargetRange: {
      min: Math.max(90, Math.round(carbsMid * 0.85)),
      max: Math.max(Math.round(carbsMid * 1.15), carbsMid + 10),
      midpoint: carbsMid,
      unit: 'g/day',
      note: 'Balanced carbohydrate band (ICMR-NIN AMDR 45–65% unless therapeutic restriction applies).',
    },
    fatTargetRange: {
      min: fatMin,
      max: fatMax,
      midpoint: fatMid,
      unit: 'g/day',
      note: 'Healthy dietary fat band (20–35% total energy).',
    },
    fiberTargetRange,
    isKeto: false,
    ketoCarbLimitG: null,
  };
}

export interface UnifiedNutritionTargets {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: string;
  goal: string;
  activity: string;
  dietaryPreference: string;
  safetyEval: SafetyScreeningEvaluation;
  hasRenal: boolean;
  eerRange: UncertaintyRange;
  calorieTargetRange: UncertaintyRange;
  proteinTargetRange: UncertaintyRange;
  carbsTargetRange: UncertaintyRange;
  fatTargetRange: UncertaintyRange;
  fiberTargetRange: UncertaintyRange;
  hydrationRange: UncertaintyRange;
  caloriesTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  deficitsCapped: boolean;
  deficitCapReason: string | null;
  isKeto: boolean;
  ketoCarbLimitG: number | null;
}

export function computeUnifiedNutritionTargets(params: {
  profile: Profile;
  safetyScreening?: SafetyScreeningProfile | null;
  safetyEvaluation?: SafetyScreeningEvaluation | null;
  weightKgOverride?: number | null;
  activityOverride?: string;
  goalOverride?: string;
  dietaryPreferenceOverride?: string;
  trainingDaysOverride?: number;
  caloriesTargetOverride?: number | null;
  proteinTargetOverride?: number | null;
  waterTargetOverride?: number | null;
}): UnifiedNutritionTargets {
  const { profile } = params;
  const combinedFoodPreferences = Array.from(
    new Set([
      ...(profile.food_preferences ?? []),
      ...(params.safetyScreening?.allergiesAndIntolerances ?? []),
    ]),
  );
  const normalizedScreening = normalizeSafetyScreening(
    params.safetyScreening,
    combinedFoodPreferences,
  );
  const effectiveWeight =
    typeof params.weightKgOverride === 'number' && Number.isFinite(params.weightKgOverride) && params.weightKgOverride > 20
      ? params.weightKgOverride
      : profile.weight_kg ?? DEFAULT_WEIGHT_KG;
  const effectiveHeight = profile.height_cm ?? DEFAULT_HEIGHT_CM;
  const effectiveAge = profile.age ?? DEFAULT_AGE;
  const effectiveSex = profile.sex || DEFAULT_SEX;
  const effectiveGoal = params.goalOverride || profile.goal || DEFAULT_GOAL;
  const effectiveActivity = params.activityOverride || profile.daily_activity || DEFAULT_ACTIVITY;
  const effectiveDiet = params.dietaryPreferenceOverride || profile.dietary_preference || 'balanced';
  const effectiveTrainingDays = params.trainingDaysOverride ?? profile.training_days_per_week ?? 4;

  const effectiveProfile: Profile = {
    ...profile,
    weight_kg: effectiveWeight,
    height_cm: effectiveHeight,
    age: effectiveAge,
    sex: effectiveSex,
    goal: effectiveGoal,
    daily_activity: effectiveActivity,
    dietary_preference: effectiveDiet,
    food_preferences: combinedFoodPreferences,
  };

  const safetyEval =
    params.safetyEvaluation ?? evaluateSafetyScreening(normalizedScreening, effectiveProfile, []);
  const hasRenal = safetyEval.hasRenal;

  const { eerRange, calorieTargetRange, deficitsCapped, deficitCapReason } =
    computeEerAndCalorieTargetRange({
      weightKg: effectiveWeight,
      heightCm: effectiveHeight,
      age: effectiveAge,
      sex: effectiveSex,
      goal: effectiveGoal,
      activity: effectiveActivity,
      blocksCalorieDeficit: safetyEval.blocksCalorieDeficit,
    });

  const proteinTargetRange = computeProteinTargetRange(
    effectiveWeight,
    effectiveHeight,
    effectiveAge,
    effectiveGoal,
    hasRenal,
    { blocksHighProteinPrescription: safetyEval.blocksHighProteinPrescription },
  );
  const hydrationRange = computeHydrationRange(effectiveWeight, effectiveTrainingDays);

  const sexCalorieFloor = effectiveSex === 'female' ? 1200 : 1500;
  let caloriesTarget =
    typeof params.caloriesTargetOverride === 'number' && Number.isFinite(params.caloriesTargetOverride)
      ? Math.round(params.caloriesTargetOverride)
      : calorieTargetRange.midpoint;

  if (safetyEval.blocksCalorieDeficit) {
    caloriesTarget = Math.max(caloriesTarget, calorieTargetRange.midpoint, eerRange.midpoint);
  }
  caloriesTarget = Math.max(sexCalorieFloor, caloriesTarget);

  let rawProteinTarget =
    typeof params.proteinTargetOverride === 'number' && Number.isFinite(params.proteinTargetOverride)
      ? Math.round(params.proteinTargetOverride)
      : proteinTargetRange.midpoint;

  if (safetyEval.blocksHighProteinPrescription || hasRenal) {
    rawProteinTarget = Math.min(
      proteinTargetRange.max,
      Math.max(proteinTargetRange.min, rawProteinTarget),
    );
  }
  rawProteinTarget = Math.max(40, rawProteinTarget);

  const macros = computeMacroSplitTargets({
    caloriesTarget,
    proteinTargetG: rawProteinTarget,
    dietaryPreference: effectiveDiet,
    foodPreferences: combinedFoodPreferences,
    ketoCarbLimitG: profile.keto_carb_limit_g ?? null,
    proteinMinG: proteinTargetRange.min,
    proteinMaxG: safetyEval.blocksHighProteinPrescription || hasRenal ? proteinTargetRange.max : 400,
  });

  const waterTargetMl =
    typeof params.waterTargetOverride === 'number' && Number.isFinite(params.waterTargetOverride)
      ? Math.max(1000, Math.round(params.waterTargetOverride))
      : hydrationRange.midpoint;

  return {
    weightKg: effectiveWeight,
    heightCm: effectiveHeight,
    age: effectiveAge,
    sex: effectiveSex,
    goal: effectiveGoal,
    activity: effectiveActivity,
    dietaryPreference: effectiveDiet,
    safetyEval,
    hasRenal,
    eerRange,
    calorieTargetRange,
    proteinTargetRange,
    carbsTargetRange: macros.carbsTargetRange,
    fatTargetRange: macros.fatTargetRange,
    fiberTargetRange: macros.fiberTargetRange,
    hydrationRange,
    caloriesTarget,
    proteinTargetG: macros.proteinTargetG,
    carbsTargetG: macros.carbsTargetG,
    fatTargetG: macros.fatTargetG,
    fiberTargetG: macros.fiberTargetG,
    waterTargetMl,
    deficitsCapped,
    deficitCapReason,
    isKeto: macros.isKeto,
    ketoCarbLimitG: macros.ketoCarbLimitG,
  };
}
