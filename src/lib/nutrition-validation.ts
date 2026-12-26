import type { Meal, Profile } from '@/types/database';
import type { Food, MealSlot } from '@/lib/food-catalog';
import { FOODS } from '@/lib/food-catalog';
import { foodsForSlot, isFoodAllowed, sumMacros } from '@/lib/nutrition-core';
import {
  computeBmrMifflin,
  computeEerAndCalorieTargetRange,
  computeHydrationRange,
  computeMacroSplitTargets,
  computeProteinTargetRange,
  computeUnifiedNutritionTargets,
  getActivityMultiplier,
  resolveKetoCarbLimitG,
} from '@/lib/nutrition-targets';
import {
  evaluateSafetyScreening,
  normalizeSafetyScreening,
} from '@/lib/safety-screening';
import type {
  FoodGroupKey,
  NutritionalValidationReport,
  SafetyScreeningProfile,
  UncertaintyRange,
} from '@/types/safety';

export {
  computeBmrMifflin,
  computeEerAndCalorieTargetRange,
  computeHydrationRange,
  computeMacroSplitTargets,
  computeProteinTargetRange,
  computeUnifiedNutritionTargets,
  getActivityMultiplier,
  resolveKetoCarbLimitG,
};

export const FOOD_GROUP_LABELS: Record<FoodGroupKey, string> = {
  cereals_millets: 'Cereals, Whole Grains & Millets',
  pulses_legumes_protein: 'Pulses, Legumes, Eggs & Lean Protein',
  vegetables: 'Green & Colorful Vegetables',
  fruits: 'Whole Seasonal Fruits',
  dairy_or_fortified_alt: 'Milk, Curd / Paneer or Fortified Alt',
  nuts_seeds_healthy_fats: 'Nuts, Seeds & Healthy Fats',
};

const ALLERGEN_CHECKS: { key: string; matchers: string[]; test: (f: Food) => boolean }[] = [
  { key: 'dairy-free', matchers: ['dairy', 'milk', 'lactose', 'casein', 'whey'], test: f => f.contains_dairy },
  { key: 'gluten-free', matchers: ['gluten', 'wheat', 'celiac'], test: f => f.contains_gluten },
  { key: 'nut-free', matchers: ['nut', 'tree nut', 'almond', 'walnut', 'pistachio', 'cashew'], test: f => f.contains_nuts },
  { key: 'peanut-free', matchers: ['peanut', 'groundnut'], test: f => f.contains_peanuts },
  { key: 'egg-free', matchers: ['egg'], test: f => f.contains_egg },
  { key: 'soy-free', matchers: ['soy', 'tofu', 'edamame'], test: f => f.contains_soy },
  { key: 'fish-free', matchers: ['fish', 'salmon', 'tuna', 'seafood'], test: f => f.contains_fish },
  { key: 'shellfish-free', matchers: ['shellfish', 'shrimp', 'prawn', 'crab'], test: f => f.contains_shellfish },
  { key: 'sesame-free', matchers: ['sesame', 'tahini'], test: f => f.contains_sesame },
];

export function validateNutritionPlan(params: {
  profile: Profile;
  meals: Meal[];
  caloriesTarget?: number;
  proteinTargetG?: number;
  safetyScreening?: SafetyScreeningProfile | null;
  autoRemediateMeals?: boolean;
}): {
  report: NutritionalValidationReport;
  remediatedMeals: Meal[];
} {
  const { profile, meals, safetyScreening, autoRemediateMeals = true } = params;
  const screening = normalizeSafetyScreening(safetyScreening, profile.food_preferences ?? []);
  const safetyEval = evaluateSafetyScreening(screening, profile, []);

  const unified = computeUnifiedNutritionTargets({
    profile,
    safetyScreening: screening,
    safetyEvaluation: safetyEval,
    caloriesTargetOverride: params.caloriesTarget ?? null,
    proteinTargetOverride: params.proteinTargetG ?? null,
  });

  const {
    age,
    hasRenal,
    eerRange,
    calorieTargetRange,
    proteinTargetRange,
    carbsTargetRange,
    fatTargetRange,
    fiberTargetRange,
    hydrationRange,
    caloriesTarget: effectiveCalMid,
    proteinTargetG: effectiveProteinMid,
    deficitsCapped,
    deficitCapReason,
    isKeto,
    ketoCarbLimitG,
  } = unified;

  const combinedAllergens = Array.from(
    new Set([...(profile.food_preferences ?? []), ...screening.allergiesAndIntolerances]),
  );

  const autoRemediations: string[] = [];
  if (deficitsCapped && deficitCapReason) {
    autoRemediations.push(deficitCapReason);
  }

  // Check meals against dietary preference & allergen exclusions + auto-remediate
  const foodById = new Map(FOODS.map(f => [f.id, f]));
  let workingMeals = meals.map(m => ({ ...m }));
  const allergenViolations: string[] = [];

  const KEYWORD_ALLERGEN_PATTERNS: { key: string; matchers: string[]; keywords: RegExp }[] = [
    { key: 'dairy-free', matchers: ['dairy', 'milk', 'lactose', 'casein', 'whey'], keywords: /\b(milk|dairy|butter|ghee|cheese|paneer|yogurt|curd|cream|whey|casein|raita|lassi)\b/i },
    { key: 'gluten-free', matchers: ['gluten', 'wheat', 'celiac'], keywords: /\b(wheat|roti|naan|chapati|paratha|bread|toast|pasta|noodle|seitan|barley|rye|flour|maida|sooji|semolina)\b/i },
    { key: 'nut-free', matchers: ['nut', 'tree nut', 'almond', 'walnut', 'pistachio', 'cashew'], keywords: /\b(almond|walnut|cashew|pistachio|hazelnut|pecan|macadamia|badam|kaju|nut)\b/i },
    { key: 'peanut-free', matchers: ['peanut', 'groundnut'], keywords: /\b(peanut|peanuts|groundnut|moongphali)\b/i },
    { key: 'egg-free', matchers: ['egg'], keywords: /\b(egg|eggs|omelette|frittata|bhurji|mayonnaise)\b/i },
    { key: 'soy-free', matchers: ['soy', 'tofu', 'edamame'], keywords: /\b(soy|soya|tofu|edamame|tempeh|miso|tamari)\b/i },
    { key: 'fish-free', matchers: ['fish', 'salmon', 'tuna', 'seafood'], keywords: /\b(fish|salmon|tuna|cod|mackerel|rohu|hilsa|pomfret|seafood)\b/i },
    { key: 'shellfish-free', matchers: ['shellfish', 'shrimp', 'prawn', 'crab'], keywords: /\b(shrimp|prawn|crab|lobster|shellfish|squid|calamari)\b/i },
    { key: 'sesame-free', matchers: ['sesame', 'tahini'], keywords: /\b(sesame|tahini|til)\b/i },
  ];

  const unverifiedMealNotices: string[] = [];

  const mappedMeals: (Meal | null)[] = workingMeals.map(meal => {
    const catalogFood = meal.food_id ? foodById.get(meal.food_id) : undefined;
    const textBlob = [meal.name, meal.description, ...(meal.ingredients ?? [])]
      .filter(Boolean)
      .join(' ');
    const hasQuickAddOverlay =
      Boolean(catalogFood) &&
      (meal.description?.toLowerCase().includes('quick add') ||
        meal.nutrition_source === 'manual_entry');

    if (!catalogFood || hasQuickAddOverlay) {
      const textHits = KEYWORD_ALLERGEN_PATTERNS.filter(
        chk =>
          combinedAllergens.some(a => chk.matchers.some(m => a.toLowerCase().includes(m))) &&
          chk.keywords.test(textBlob),
      ).map(c => c.key);

      if (textHits.length > 0) {
        allergenViolations.push(
          `${meal.name}: potential unverified ingredient conflict (${textHits.join(', ')})`,
        );
      }

      if (!catalogFood) {
        unverifiedMealNotices.push(
          `"${meal.name}" is an ${meal.nutrition_source === 'ai_photo_estimate' ? 'AI photo estimate' : 'unverified custom entry'} — hidden ingredients and allergens cannot be guaranteed from non-catalog logs.`,
        );
        return meal;
      }
    }

    if (!catalogFood) return meal;

    const allowed = isFoodAllowed(catalogFood, profile.dietary_preference, combinedAllergens);
    if (allowed) return meal;

    const violatedReasons = ALLERGEN_CHECKS.filter(
      chk =>
        combinedAllergens.some(a => chk.matchers.some(m => a.toLowerCase().includes(m))) &&
        chk.test(catalogFood),
    ).map(c => c.key);

    const reasonText =
      violatedReasons.length > 0
        ? `violates allergen/intolerance (${violatedReasons.join(', ')})`
        : `conflicts with ${profile.dietary_preference.replace(/_/g, ' ')} preference`;

    if (autoRemediateMeals) {
      const slot = (['breakfast', 'lunch', 'snack', 'dinner'].includes(meal.meal_type)
        ? meal.meal_type
        : 'lunch') as MealSlot;
      const safeCandidates = foodsForSlot(slot, profile.dietary_preference, combinedAllergens);
      if (safeCandidates.length > 0) {
        const replacement = safeCandidates[0];
        autoRemediations.push(
          `Replaced "${meal.name}" (${reasonText}) with allergen-safe "${replacement.name}".`,
        );
        return {
          ...meal,
          food_id: replacement.id,
          name: replacement.name,
          description: replacement.description,
          serving_size: replacement.serving_label,
          calories: replacement.calories,
          protein_g: replacement.protein_g,
          carbs_g: replacement.carbs_g,
          fat_g: replacement.fat_g,
          nutrition_source: 'verified_catalog',
        };
      }

      autoRemediations.push(
        `Removed "${meal.name}" (${reasonText}) — no safe catalog match found for this slot under all active restrictions.`,
      );
      return null;
    }

    allergenViolations.push(`${meal.name}: ${reasonText}`);
    return meal;
  });

  workingMeals = mappedMeals.filter((m): m is Meal => m !== null);

  // Evaluate daily planned macros, fibre & food group diversity
  const planned = sumMacros(workingMeals);
  const totalCalPlanned = Math.max(1, planned.calories);
  const proteinPct = Math.round(((planned.protein_g * 4) / totalCalPlanned) * 100);
  const carbsPct = Math.round(((planned.carbs_g * 4) / totalCalPlanned) * 100);
  const fatPct = Math.round(((planned.fat_g * 9) / totalCalPlanned) * 100);

  let estimatedDailyFiberG = 0;
  const presentGroupsSet = new Set<FoodGroupKey>();

  for (const m of workingMeals) {
    const f = m.food_id ? foodById.get(m.food_id) : undefined;
    const qty = m.quantity ?? 1;
    if (f) {
      estimatedDailyFiberG += f.fiber_g * qty;
      f.food_groups.forEach(g => presentGroupsSet.add(g));
    } else {
      estimatedDailyFiberG += Math.max(2, Math.round((m.carbs_g ?? 20) * 0.12));
    }
  }
  estimatedDailyFiberG = Math.round(estimatedDailyFiberG);

  const allGroups: FoodGroupKey[] = [
    'cereals_millets',
    'pulses_legumes_protein',
    'vegetables',
    'fruits',
    'dairy_or_fortified_alt',
    'nuts_seeds_healthy_fats',
  ];
  const presentFoodGroups = allGroups.filter(g => presentGroupsSet.has(g));
  const missingFoodGroups = allGroups.filter(g => !presentGroupsSet.has(g));
  const foodGroupDiversityScore = presentFoodGroups.length;

  const isKetogenicCompliant =
    isKeto && ketoCarbLimitG !== null
      ? workingMeals.length > 0 && planned.carbs_g <= ketoCarbLimitG
      : null;

  const amdrWarnings: string[] = [];
  if (!isKeto) {
    if (fatPct > 38) {
      amdrWarnings.push(`Planned fat energy (${fatPct}%) exceeds ICMR-NIN 20–35% AMDR ceiling.`);
    }
    if (carbsPct < 30 && profile.goal !== 'fat_loss') {
      amdrWarnings.push(`Planned carbohydrates (${carbsPct}%) fall below typical ICMR-NIN active energy balance.`);
    }
  } else {
    if (ketoCarbLimitG !== null && planned.carbs_g > ketoCarbLimitG) {
      amdrWarnings.push(
        `Planned daily carbohydrates (${planned.carbs_g}g) exceed your configured ketogenic limit (${ketoCarbLimitG}g/day) — plan is not strictly ketogenic.`,
      );
    }
    if (safetyEval.blocksCalorieDeficit || screening.pregnantOrPostpartum) {
      amdrWarnings.push('Very low-carb keto diets are discouraged during pregnancy or active clinical restrictions.');
    }
  }
  if (planned.protein_g < proteinTargetRange.min * 0.8) {
    amdrWarnings.push(
      `Planned meal protein (${Math.round(planned.protein_g)}g) is below target floor (${proteinTargetRange.min}g). Add a high-protein snack or portion bump.`,
    );
  }

  const fiberAdequate = estimatedDailyFiberG >= Math.max(20, fiberTargetRange.min - 4);
  const guidanceNotes: string[] = [...unverifiedMealNotices];

  let planLimitationNote: string | null = null;
  if (workingMeals.length === 0) {
    planLimitationNote =
      'No verified catalog foods satisfy all active dietary, keto, and allergen exclusions without violating safety constraints.';
    guidanceNotes.push(planLimitationNote);
  } else {
    const calDiffPct = Math.abs(planned.calories - effectiveCalMid) / Math.max(1, effectiveCalMid);
    const proDiffPct = Math.abs(planned.protein_g - effectiveProteinMid) / Math.max(1, effectiveProteinMid);
    const ketoOverLimit = isKeto && ketoCarbLimitG !== null && planned.carbs_g > ketoCarbLimitG;
    if (calDiffPct > 0.1 || proDiffPct > 0.1 || ketoOverLimit || workingMeals.length < 4) {
      const calSignPct = Math.round(((planned.calories - effectiveCalMid) / Math.max(1, effectiveCalMid)) * 1000) / 10;
      const proSignPct = Math.round(((planned.protein_g - effectiveProteinMid) / Math.max(1, effectiveProteinMid)) * 1000) / 10;
      const calLabel = `${calSignPct > 0 ? '+' : ''}${calSignPct}%`;
      const proLabel = `${proSignPct > 0 ? '+' : ''}${proSignPct}%`;
      planLimitationNote = ketoOverLimit
        ? `Available catalog foods under active filters reach ${Math.round(planned.calories)} kcal (${calLabel}), ${Math.round(planned.protein_g)}g protein (${proLabel}), and ${Math.round(planned.carbs_g)}g carbs — exceeding your ≤${ketoCarbLimitG}g ketogenic cap.`
        : isKeto && ketoCarbLimitG !== null
        ? `Keeping carbohydrates within your ≤${ketoCarbLimitG}g ketogenic limit caps verified catalog meals at ${Math.round(planned.calories)} kcal (${calLabel}) and ${Math.round(planned.protein_g)}g protein (${proLabel}) within 0.5×–2.5× portions.`
        : `Verified catalog meals under current diet/allergen filters reach ${Math.round(planned.calories)} kcal (${calLabel}) and ${Math.round(planned.protein_g)}g protein (${proLabel}) vs target ${Math.round(effectiveCalMid)} kcal · ${Math.round(effectiveProteinMid)}g protein within 0.5×–2.5× portions.`;
      guidanceNotes.push(planLimitationNote);
    }
  }

  if (!fiberAdequate) {
    guidanceNotes.push(
      `Estimated fibre (${estimatedDailyFiberG}g) is below the ICMR-NIN ${fiberTargetRange.min}–${fiberTargetRange.max}g/day target. Add sabzi greens, moong/chickpeas, oats, chia, or whole seasonal fruit.`,
    );
  }
  if (missingFoodGroups.length > 0) {
    guidanceNotes.push(
      `To boost micronutrient diversity (${foodGroupDiversityScore}/6 ICMR-NIN food groups covered), incorporate: ${missingFoodGroups
        .map(g => FOOD_GROUP_LABELS[g])
        .join(', ')}.`,
    );
  }

  const clinicalNutritionBlocks: string[] = [];
  if (!safetyEval.screeningCompleted) {
    clinicalNutritionBlocks.push(
      'Baseline PAR-Q+ health & allergen screening is incomplete: calorie deficits and elevated high-protein prescriptions remain paused until completed.',
    );
  }
  if (safetyEval.underweightBmi && safetyEval.bmi !== null) {
    clinicalNutritionBlocks.push(
      `Underweight BMI safeguard (${safetyEval.bmi.toFixed(1)} < 18.5): automatic calorie deficits are disabled.`,
    );
  }
  if (screening.breastfeeding) {
    clinicalNutritionBlocks.push(
      'Breastfeeding / lactation safeguard: automatic calorie deficits are disabled to protect maternal nutrition and hydration.',
    );
  }
  if (safetyEval.blocksCalorieDeficit && safetyEval.screeningCompleted && !safetyEval.underweightBmi && !screening.breastfeeding) {
    clinicalNutritionBlocks.push(
      'Aggressive calorie deficits are locked for safety (medical clearance, pregnancy, disordered-eating safeguard, renal restriction, or youth age).',
    );
  }
  if (hasRenal) {
    clinicalNutritionBlocks.push(
      'Chronic kidney condition reported: elevated athletic protein dosing (>1.0 g/kg) is paused pending registered renal dietitian guidance.',
    );
  }

  const status: NutritionalValidationReport['status'] =
    clinicalNutritionBlocks.length > 0 || allergenViolations.length > 0
      ? clinicalNutritionBlocks.length > 0 && safetyEval.requiresMedicalClearance
        ? 'blocked_clinical_referral'
        : 'auto_remediated'
      : autoRemediations.length > 0
      ? 'auto_remediated'
      : 'passed';

  return {
    report: {
      status,
      eerRange,
      calorieTargetRange,
      proteinTargetRange,
      carbsTargetRange,
      fatTargetRange,
      fiberTargetRange,
      hydrationRange,
      macroEnergySharesPct: { proteinPct, carbsPct, fatPct },
      plannedTotals: planned,
      ketoCarbLimitG,
      isKetogenicCompliant,
      planLimitationNote,
      amdrCompliant: amdrWarnings.length === 0,
      amdrWarnings,
      estimatedDailyFiberG,
      fiberAdequate,
      presentFoodGroups,
      missingFoodGroups,
      foodGroupDiversityScore,
      enforcedAllergens: combinedAllergens,
      allergenViolations,
      clinicalNutritionBlocks,
      autoRemediations,
      guidanceNotes,
      evidenceRefIds: [
        'icmr_nin_dgi_2024',
        'icmr_nin_rda_2020',
        'issn_protein_2017',
        'mifflin_eer_uncertainty',
        'fluid_hydration_consensus',
        ...(age >= 60 || profile.goal === 'healthy_ageing' ? ['protage_protein_2013'] : []),
      ],
    },
    remediatedMeals: workingMeals,
  };
}
