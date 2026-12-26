import type { Goal } from '@/types/database';
import type { AnatomicalMuscleId } from '@/types/physique';

export type EvidenceStrength =
  | 'established_evidence'
  | 'professional_consensus'
  | 'estimate'
  | 'celebrity_reported';

export type EvidenceDomain =
  | 'workout'
  | 'nutrition'
  | 'safety'
  | 'hydration'
  | 'recovery';

export interface EvidenceReference {
  id: string;
  title: string;
  organizationOrAuthors: string;
  publicationDate: string;
  evidenceStrength: EvidenceStrength;
  domain: EvidenceDomain;
  scope: string;
  keyThresholds: string;
  referenceUrl: string;
}

export type ChronicConditionKey =
  | 'none'
  | 'hypertension_controlled'
  | 'uncontrolled_hypertension'
  | 'heart_disease'
  | 'diabetes_diet_or_oral'
  | 'diabetes_on_insulin'
  | 'kidney_disease'
  | 'asthma_respiratory'
  | 'arthritis_osteoporosis';

export type MedicationFlagKey =
  | 'none'
  | 'beta_blocker_or_cardiac'
  | 'insulin_or_sulfonylurea'
  | 'anticoagulant'
  | 'corticosteroid_chronic';

export interface SafetyScreeningProfile {
  parqCardiacOrChestPain: boolean;
  dizzinessOrSyncope: boolean;
  pregnantOrPostpartum: boolean;
  breastfeeding: boolean;
  recentSurgeryOrAcuteInjury: boolean;
  disorderedEatingHistory: boolean;
  severeJointPain: boolean;
  diagnosedChronicConditions: ChronicConditionKey[];
  medicationsAffectingExercise: MedicationFlagKey[];
  allergiesAndIntolerances: string[];
  physicianClearedForExercise: boolean;
  customClinicalNotes: string;
  completedAt: string | null;
  updatedAt: string;
}

export type SafetyClearanceTier =
  | 'unrestricted'
  | 'modified_joint_safe'
  | 'clinical_supervision_required';

export interface SafetyScreeningEvaluation {
  screeningCompleted: boolean;
  tier: SafetyClearanceTier;
  requiresMedicalClearance: boolean;
  blocksUnrestrictedTraining: boolean;
  blocksCalorieDeficit: boolean;
  blocksHighProteinPrescription: boolean;
  hasRenal: boolean;
  underweightBmi: boolean;
  bmi: number | null;
  triggerReasons: string[];
  referralProfessionals: string[];
  referralSummary: string;
  exerciseGuardrails: string[];
  nutritionGuardrails: string[];
  evidenceRefIds: string[];
}

export interface GoalProgrammingSpec {
  goalKey: Goal;
  label: string;
  shortSubtitle: string;
  primaryMechanism: string;
  repRangeCompound: string;
  repRangeAccessory: string;
  intensityPct1Rm: string;
  rpeRange: string;
  restCompoundSec: number;
  restAccessorySec: number;
  weeklySetsPerMuscle: {
    beginner: [number, number];
    intermediate: [number, number];
    advanced: [number, number];
  };
  recommendedFrequencyPerWeek: [number, number];
  minInterSessionRecoveryHours: 24 | 48 | 72;
  maxWeeklyVolumeJumpPct: number;
  allowHighImpactPlyometrics: boolean;
  progressionModel: string;
  cardioGuideline: string;
  evidenceRefIds: string[];
}

export interface UncertaintyRange {
  min: number;
  max: number;
  midpoint: number;
  unit: string;
  note: string;
}

export type FoodGroupKey =
  | 'cereals_millets'
  | 'pulses_legumes_protein'
  | 'vegetables'
  | 'fruits'
  | 'dairy_or_fortified_alt'
  | 'nuts_seeds_healthy_fats';

export interface NutritionalValidationReport {
  status: 'passed' | 'auto_remediated' | 'blocked_clinical_referral';
  eerRange: UncertaintyRange;
  calorieTargetRange: UncertaintyRange;
  proteinTargetRange: UncertaintyRange;
  carbsTargetRange: UncertaintyRange;
  fatTargetRange: UncertaintyRange;
  fiberTargetRange: UncertaintyRange;
  hydrationRange: UncertaintyRange;
  macroEnergySharesPct: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  plannedTotals?: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
  ketoCarbLimitG?: number | null;
  isKetogenicCompliant?: boolean | null;
  planLimitationNote?: string | null;
  amdrCompliant: boolean;
  amdrWarnings: string[];
  estimatedDailyFiberG: number;
  fiberAdequate: boolean;
  presentFoodGroups: FoodGroupKey[];
  missingFoodGroups: FoodGroupKey[];
  foodGroupDiversityScore: number; // 0..6
  enforcedAllergens: string[];
  allergenViolations: string[];
  clinicalNutritionBlocks: string[];
  autoRemediations: string[];
  guidanceNotes: string[];
  evidenceRefIds: string[];
}

export type ValidationIssueSeverity = 'error' | 'warning' | 'info';

export interface PlanValidationIssue {
  id: string;
  severity: ValidationIssueSeverity;
  domain: 'workout' | 'nutrition' | 'safety' | 'recovery';
  code: string;
  message: string;
  autoFixed: boolean;
  fixApplied?: string;
}

export interface ContinuousValidationReport {
  status: 'passed' | 'auto_remediated' | 'blocked_clinical_referral';
  validatedAt: string;
  safetyTier: SafetyClearanceTier;
  goalSpecLabel: string;
  issues: PlanValidationIssue[];
  remediationsApplied: string[];
  weeklyMuscleSetEstimates: Partial<Record<AnatomicalMuscleId, number>>;
  recoveryConflictsDetected: number;
  nutritionStatus: NutritionalValidationReport['status'] | null;
  evidenceRefIds: string[];
}

export type ProfessionalReviewStatus =
  | 'pending_review'
  | 'approved'
  | 'changes_requested';

export type ReviewerRole =
  | 'Certified Strength & Conditioning Professional'
  | 'Registered Dietitian / Clinical Nutritionist'
  | 'Sports Medicine / Exercise Physiologist';

export interface ProfessionalReviewItem {
  id: string;
  category: 'programme_template' | 'nutrition_rule' | 'safety_policy';
  title: string;
  summary: string;
  scopeDescription: string;
  evidenceRefIds: string[];
  requiredReviewerRole: ReviewerRole;
  status: ProfessionalReviewStatus;
  reviewerName: string | null;
  reviewerCredentialId: string | null;
  reviewedAt: string | null;
  reviewNotes: string;
}
