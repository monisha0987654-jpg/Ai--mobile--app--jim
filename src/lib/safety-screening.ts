import type { Profile } from '@/types/database';
import type { InjuryFlagKey } from '@/types/physique';
import type {
  ChronicConditionKey,
  MedicationFlagKey,
  SafetyScreeningEvaluation,
  SafetyScreeningProfile,
} from '@/types/safety';

export const CHRONIC_CONDITION_OPTIONS: {
  key: ChronicConditionKey;
  label: string;
  requiresClearance: boolean;
}[] = [
  { key: 'none', label: 'None reported', requiresClearance: false },
  { key: 'heart_disease', label: 'Cardiovascular / Heart Condition', requiresClearance: true },
  { key: 'uncontrolled_hypertension', label: 'Uncontrolled High Blood Pressure (>160/100)', requiresClearance: true },
  { key: 'hypertension_controlled', label: 'Mild / Physician-Managed Blood Pressure', requiresClearance: false },
  { key: 'diabetes_on_insulin', label: 'Insulin-Dependent Diabetes / Frequent Hypoglycemia', requiresClearance: true },
  { key: 'diabetes_diet_or_oral', label: 'Type 2 Diabetes (Stable on Diet / Oral Meds)', requiresClearance: false },
  { key: 'kidney_disease', label: 'Chronic Kidney / Renal Condition', requiresClearance: true },
  { key: 'asthma_respiratory', label: 'Asthma / Respiratory Condition', requiresClearance: false },
  { key: 'arthritis_osteoporosis', label: 'Osteoarthritis / Osteopenia / Osteoporosis', requiresClearance: false },
];

export const MEDICATION_FLAG_OPTIONS: {
  key: MedicationFlagKey;
  label: string;
  requiresClearance: boolean;
}[] = [
  { key: 'none', label: 'No exercise-limiting medications', requiresClearance: false },
  { key: 'beta_blocker_or_cardiac', label: 'Beta-Blockers / Heart Rhythm Medications', requiresClearance: true },
  { key: 'insulin_or_sulfonylurea', label: 'Insulin / Sulfonylureas (Glucose-Lowering)', requiresClearance: true },
  { key: 'anticoagulant', label: 'Blood Thinners / Anticoagulants', requiresClearance: true },
  { key: 'corticosteroid_chronic', label: 'Chronic Oral Corticosteroids', requiresClearance: true },
];

export const ALLERGEN_AND_INTOLERANCE_OPTIONS: { key: string; label: string }[] = [
  { key: 'dairy-free', label: 'Dairy / Lactose Intolerance' },
  { key: 'gluten-free', label: 'Gluten / Wheat Sensitivity' },
  { key: 'nut-free', label: 'Tree Nut Allergy' },
  { key: 'peanut-free', label: 'Peanut Allergy' },
  { key: 'egg-free', label: 'Egg Allergy' },
  { key: 'soy-free', label: 'Soy Allergy' },
  { key: 'fish-free', label: 'Fish Allergy' },
  { key: 'shellfish-free', label: 'Shellfish Allergy' },
  { key: 'sesame-free', label: 'Sesame / Tahini Allergy' },
];

export function buildDefaultSafetyScreening(): SafetyScreeningProfile {
  const now = new Date().toISOString();
  return {
    parqCardiacOrChestPain: false,
    dizzinessOrSyncope: false,
    pregnantOrPostpartum: false,
    breastfeeding: false,
    recentSurgeryOrAcuteInjury: false,
    disorderedEatingHistory: false,
    severeJointPain: false,
    diagnosedChronicConditions: ['none'],
    medicationsAffectingExercise: ['none'],
    allergiesAndIntolerances: [],
    physicianClearedForExercise: false,
    customClinicalNotes: '',
    completedAt: null,
    updatedAt: now,
  };
}

export const LACTATION_CONDITION_SENTINEL = '__lactation_breastfeeding';

export function normalizeSafetyScreening(
  raw?: Partial<SafetyScreeningProfile> | null,
  profileFoodPrefs: string[] = [],
): SafetyScreeningProfile {
  const def = buildDefaultSafetyScreening();
  if (!raw) {
    return {
      ...def,
      allergiesAndIntolerances: [...profileFoodPrefs],
    };
  }
  const mergedAllergies = Array.from(
    new Set([
      ...(Array.isArray(raw.allergiesAndIntolerances) ? raw.allergiesAndIntolerances : []),
      ...profileFoodPrefs,
    ]),
  );
  const rawConditions = Array.isArray(raw.diagnosedChronicConditions)
    ? raw.diagnosedChronicConditions
    : [];
  const hasLactationSentinel = rawConditions.some(
    c => String(c) === LACTATION_CONDITION_SENTINEL,
  );
  const cleanedConditions = rawConditions.filter(
    c => String(c) !== LACTATION_CONDITION_SENTINEL,
  ) as ChronicConditionKey[];
  const conditions =
    cleanedConditions.length > 0 ? cleanedConditions : (['none'] as ChronicConditionKey[]);
  const meds =
    Array.isArray(raw.medicationsAffectingExercise) && raw.medicationsAffectingExercise.length > 0
      ? raw.medicationsAffectingExercise
      : ['none' as MedicationFlagKey];

  return {
    parqCardiacOrChestPain: Boolean(raw.parqCardiacOrChestPain),
    dizzinessOrSyncope: Boolean(raw.dizzinessOrSyncope),
    pregnantOrPostpartum: Boolean(raw.pregnantOrPostpartum),
    breastfeeding: Boolean(raw.breastfeeding) || hasLactationSentinel,
    recentSurgeryOrAcuteInjury: Boolean(raw.recentSurgeryOrAcuteInjury),
    disorderedEatingHistory: Boolean(raw.disorderedEatingHistory),
    severeJointPain: Boolean(raw.severeJointPain),
    diagnosedChronicConditions: conditions,
    medicationsAffectingExercise: meds,
    allergiesAndIntolerances: mergedAllergies,
    physicianClearedForExercise: Boolean(raw.physicianClearedForExercise),
    customClinicalNotes: typeof raw.customClinicalNotes === 'string' ? raw.customClinicalNotes : '',
    completedAt: raw.completedAt ?? null,
    updatedAt: raw.updatedAt ?? def.updatedAt,
  };
}

export function evaluateSafetyScreening(
  screening: SafetyScreeningProfile,
  profile: Partial<Profile> | null,
  injuries: InjuryFlagKey[] = [],
): SafetyScreeningEvaluation {
  const age = profile?.age ?? 28;
  const weightKg = profile?.weight_kg;
  const heightCm = profile?.height_cm;
  const bmi =
    typeof weightKg === 'number' &&
    typeof heightCm === 'number' &&
    Number.isFinite(weightKg) &&
    Number.isFinite(heightCm) &&
    weightKg > 20 &&
    heightCm > 100
      ? Math.round((weightKg / ((heightCm / 100) ** 2)) * 10) / 10
      : null;
  const underweightBmi = bmi !== null && bmi < 18.5;
  const screeningCompleted = Boolean(screening.completedAt);

  const triggerReasons: string[] = [];
  const referralProfessionals = new Set<string>();
  const exerciseGuardrails: string[] = [];
  const nutritionGuardrails: string[] = [];

  let hardClinicalTrigger = false;
  let blockDeficit = false;
  let modifiedJointSafe = false;
  let hasRenalCondition = false;

  if (!screeningCompleted) {
    blockDeficit = true;
    nutritionGuardrails.push(
      'Baseline PAR-Q+ health & allergen screening is incomplete — automatic calorie deficits and high athletic protein prescriptions (>1.1 g/kg) remain locked until screening is completed.',
    );
  }

  if (screening.parqCardiacOrChestPain) {
    hardClinicalTrigger = true;
    triggerReasons.push('Reported chest pain, heart palpitations, or diagnosed cardiac symptom.');
    referralProfessionals.add('Physician / Cardiologist');
  }
  if (screening.dizzinessOrSyncope) {
    hardClinicalTrigger = true;
    triggerReasons.push('Reported unexplained dizziness, lightheadedness, or fainting episodes.');
    referralProfessionals.add('Primary Care Physician');
  }
  if (screening.pregnantOrPostpartum) {
    hardClinicalTrigger = true;
    blockDeficit = true;
    triggerReasons.push('Pregnancy or early postpartum recovery requires obstetric exercise & nutrition clearance.');
    referralProfessionals.add('OB-GYN / Prenatal Physical Therapist');
    referralProfessionals.add('Registered Dietitian');
  }
  if (screening.breastfeeding) {
    hardClinicalTrigger = true;
    blockDeficit = true;
    triggerReasons.push(
      'Breastfeeding / lactation increases energy and fluid demands — automatic calorie deficits are disabled.',
    );
    referralProfessionals.add('OB-GYN / Lactation Specialist');
    referralProfessionals.add('Registered Dietitian');
    nutritionGuardrails.push(
      'Lactation energy protection active: weight-loss deficits are paused to safeguard maternal recovery and milk supply.',
    );
  }
  if (screening.recentSurgeryOrAcuteInjury) {
    hardClinicalTrigger = true;
    triggerReasons.push('Recent surgery or acute musculoskeletal injury requires rehab progression.');
    referralProfessionals.add('Orthopedic Specialist / Physiotherapist');
  }
  if (screening.disorderedEatingHistory) {
    hardClinicalTrigger = true;
    blockDeficit = true;
    triggerReasons.push('History of disordered eating — aggressive calorie restriction and weight-loss deficits are disabled.');
    referralProfessionals.add('Registered Dietitian / Clinical Psychologist');
  }
  if (screening.severeJointPain) {
    modifiedJointSafe = true;
    triggerReasons.push('Severe or persistent joint pain flagged — impact and deep loaded ranges restricted.');
    referralProfessionals.add('Physiotherapist');
  }

  for (const cond of screening.diagnosedChronicConditions) {
    if (cond === 'none') continue;
    const opt = CHRONIC_CONDITION_OPTIONS.find(o => o.key === cond);
    if (opt?.requiresClearance) {
      hardClinicalTrigger = true;
      triggerReasons.push(`Flagged chronic condition: ${opt.label}.`);
      referralProfessionals.add('Attending Physician');
      if (cond === 'kidney_disease') {
        hasRenalCondition = true;
        blockDeficit = true;
        referralProfessionals.add('Nephrologist / Renal Dietitian');
        nutritionGuardrails.push(
          'High athletic protein dosing (>1.0 g/kg) paused pending renal dietitian protein ceiling guidance.',
        );
      }
      if (cond === 'diabetes_on_insulin') {
        referralProfessionals.add('Endocrinologist / Certified Diabetes Educator');
        nutritionGuardrails.push('Coordinate pre-/post-exercise carbohydrate timing to prevent hypoglycemia.');
      }
    } else if (opt) {
      modifiedJointSafe = true;
      exerciseGuardrails.push(
        cond === 'arthritis_osteoporosis'
          ? 'Joint-protective strength tempo with controlled eccentric load and zero ballistic impact.'
          : `Monitored RPE pacing (RPE ≤ 7.5, conversational breath check) for ${opt.label}.`,
      );
      if (cond === 'hypertension_controlled') {
        exerciseGuardrails.push('Avoid sustained Valsalva breath-holding; exhale smoothly on exertion.');
      }
    }
  }

  for (const med of screening.medicationsAffectingExercise) {
    if (med === 'none') continue;
    const opt = MEDICATION_FLAG_OPTIONS.find(o => o.key === med);
    if (opt?.requiresClearance) {
      hardClinicalTrigger = true;
      triggerReasons.push(`Medication affecting exercise physiology: ${opt.label}.`);
      referralProfessionals.add('Prescribing Physician / Clinical Pharmacist');
      if (med === 'beta_blocker_or_cardiac') {
        exerciseGuardrails.push('Use RPE (Rate of Perceived Exertion) rather than heart-rate zones due to beta-blocker blunting.');
      }
    }
  }

  if (underweightBmi && bmi !== null) {
    modifiedJointSafe = true;
    blockDeficit = true;
    triggerReasons.push(`BMI ${bmi.toFixed(1)} kg/m² is below 18.5 — automatic calorie deficits are disabled.`);
    referralProfessionals.add('Primary Care Physician / Registered Dietitian');
    nutritionGuardrails.push(
      `Underweight BMI safeguard (${bmi.toFixed(1)} < 18.5): calorie deficits are disabled in favour of nourishment and recovery.`,
    );
  }

  if (age >= 60) {
    modifiedJointSafe = true;
    exerciseGuardrails.push(
      'Healthy Ageing protocol active: 48–72h muscle recovery, controlled tempo, balance/stability focus, low-impact selection.',
    );
    if (!hasRenalCondition && screeningCompleted) {
      nutritionGuardrails.push(
        'PROT-AGE protein protection (1.2–1.5 g/kg unless renal restriction) paired with calcium/vitamin D rich food groups.',
      );
    }
  }

  if (injuries.length > 0) {
    modifiedJointSafe = true;
    exerciseGuardrails.push(
      `Joint protection active (${injuries.map(i => i.replace(/_/g, ' ')).join(', ')}).`,
    );
  }

  if (age < 18) {
    modifiedJointSafe = true;
    blockDeficit = true;
    exerciseGuardrails.push(
      'Youth athlete guardrail: technique mastery, moderate sub-maximal loads, and non-restrictive growth nutrition.',
    );
    nutritionGuardrails.push('Calorie deficits disabled under age 18; focus on nutrient density and whole foods.');
  }

  // Acute red-flag symptoms (chest pain / dizziness), pregnancy/lactation unconfirmed, or disordered-eating history ALWAYS require supervision/clearance
  // Chronic conditions & meds allow modified progression ONLY when user confirms physician clearance AND no acute red flags remain
  const unbypassableClinicalFlags =
    screening.parqCardiacOrChestPain ||
    screening.dizzinessOrSyncope ||
    screening.disorderedEatingHistory ||
    ((screening.pregnantOrPostpartum || screening.breastfeeding) &&
      !screening.physicianClearedForExercise);

  const requiresMedicalClearance =
    unbypassableClinicalFlags || (hardClinicalTrigger && !screening.physicianClearedForExercise);

  const tier = requiresMedicalClearance
    ? 'clinical_supervision_required'
    : modifiedJointSafe || hardClinicalTrigger
    ? 'modified_joint_safe'
    : 'unrestricted';

  if (requiresMedicalClearance) {
    exerciseGuardrails.unshift(
      'Unrestricted training workouts and high-intensity HIIT/heavy maximal loading are paused until physician clearance is recorded.',
    );
    if (blockDeficit) {
      nutritionGuardrails.unshift(
        'Calorie-deficit targets are disabled. Showing gentle maintenance nutrition awareness only pending clinical care.',
      );
    }
  }

  const blocksCalorieDeficit = blockDeficit || requiresMedicalClearance;
  const blocksHighProteinPrescription = !screeningCompleted || hasRenalCondition;

  const pros = Array.from(referralProfessionals);
  const referralSummary = requiresMedicalClearance
    ? `Medical/clinical screening flags require evaluation by ${
        pros.length > 0 ? pros.join(' & ') : 'a qualified healthcare professional'
      } before starting unrestricted exercise or energy deficits.`
    : !screeningCompleted
    ? 'Baseline health & allergen screening pending — holding calorie deficits and elevated protein prescriptions at conservative maintenance until screening is completed.'
    : tier === 'modified_joint_safe'
    ? 'Cleared for modified, joint-safe programming with age/injury/recovery guardrails enforced automatically.'
    : 'No active medical contraindications flagged; standard evidence-based progression applies.';

  return {
    screeningCompleted,
    tier,
    requiresMedicalClearance,
    blocksUnrestrictedTraining: requiresMedicalClearance,
    blocksCalorieDeficit,
    blocksHighProteinPrescription,
    hasRenal: hasRenalCondition,
    underweightBmi,
    bmi,
    triggerReasons,
    referralProfessionals: pros,
    referralSummary,
    exerciseGuardrails,
    nutritionGuardrails,
    evidenceRefIds: ['parq_plus_2021', 'acsm_getp_2021'],
  };
}
