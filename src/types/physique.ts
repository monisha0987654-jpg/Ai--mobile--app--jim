import type { DietaryPreference, FitnessLevel, Goal, TrainingLocation } from '@/types/database';
import type {
  ContinuousValidationReport,
  NutritionalValidationReport,
  SafetyScreeningEvaluation,
} from '@/types/safety';

export type BodyAreaKey =
  | 'glutes'
  | 'legs'
  | 'back'
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'full_body';

export type AnatomicalMuscleId =
  | 'chest'
  | 'shoulders'
  | 'back'
  | 'arms'
  | 'core'
  | 'glutes'
  | 'legs';

export type DesiredPhysiqueKey =
  | 'lean_athletic'
  | 'hypertrophy_v_taper'
  | 'glute_lower_sculpt'
  | 'functional_strength'
  | 'recomposition'
  | 'athletic_agility'
  | 'healthy_ageing_longevity'
  | 'endurance_conditioning';

export type InjuryFlagKey =
  | 'knee_sensitivity'
  | 'lower_back_strain'
  | 'shoulder_impingement'
  | 'wrist_strain'
  | 'high_impact_restricted'
  | 'neck_tension';

export type MovementPatternKey =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'horizontal_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'core_stability'
  | 'core_rotation'
  | 'isolation_arm'
  | 'calf_ankle'
  | 'conditioning'
  | 'mobility';

export interface TargetMeasurementsConfig {
  weightKg: number | null;
  bodyFatPct: number | null;
  waistCm: number | null;
  chestCm: number | null;
}

export interface PhysiqueGoalConfig {
  desiredPhysique: DesiredPhysiqueKey;
  primaryGoal: Goal;
  fitnessLevel: FitnessLevel;
  trainingDaysPerWeek: number;
  sessionDurationMin: number;
  trainingLocation: TrainingLocation;
  trainingExperienceMonths: number;
  availableEquipment: string[];
  targetBodyAreas: BodyAreaKey[];
  injuriesAndRestrictions: InjuryFlagKey[];
  customRestrictionNotes: string;
  targetMeasurements: TargetMeasurementsConfig;
  dietaryPreference: DietaryPreference;
}

export interface ExerciseBiomechanicalProfile {
  exerciseName: string;
  movementPattern: MovementPatternKey;
  biomechanicsSummary: string;
  jointLoadFlags: InjuryFlagKey[];
  recoveryHoursRequired: 24 | 36 | 48 | 72;
  primaryBodyAreas: BodyAreaKey[];
  secondaryBodyAreas: BodyAreaKey[];
  primaryMuscleIds: AnatomicalMuscleId[];
  secondaryMuscleIds: AnatomicalMuscleId[];
  progressionOption: string;
  suitableAlternatives: string[];
}

export interface PhysiqueExerciseBlueprint {
  id: string;
  exerciseName: string;
  category: 'lower_body' | 'upper_body' | 'core' | 'cardio' | 'mobility';
  movementPattern: MovementPatternKey;
  biomechanicsSummary: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  primaryMuscleIds: AnatomicalMuscleId[];
  secondaryMuscleIds: AnatomicalMuscleId[];
  sets: number;
  reps: string;
  restSeconds: number;
  restLabel: string;
  targetRpe: string;
  recoveryHoursRequired: 24 | 36 | 48 | 72;
  startingPosture: string;
  breathingCue: string;
  executionSteps: string[];
  commonMistakes: string[];
  safetyNotes: string;
  regressionOption: string;
  progressionOption: string;
  suitableAlternatives: string[];
  selectionReason: string;
  injuryAdapted: boolean;
}

export interface PhysiqueDaySplit {
  dayNumber: number;
  dayTitle: string;
  focusLabel: string;
  estimatedMinutes: number;
  targetMuscles: AnatomicalMuscleId[];
  recoveryWindowNote: string;
  exercises: PhysiqueExerciseBlueprint[];
}

export interface PhysiqueNutritionPlan {
  caloriesTarget: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fiberTargetG: number;
  waterTargetMl: number;
  calorieStrategyLabel: string;
  preWorkoutGuidance: string;
  postWorkoutGuidance: string;
}

export interface PhysiqueMilestoneRange {
  metric: string;
  startingLabel: string;
  targetLabel: string;
  estimatedWeeksMin: number;
  estimatedWeeksMax: number;
  weeklyPaceNote: string;
  uncertaintyNote: string;
}

export interface PhysiqueAdaptationEntry {
  id: string;
  createdAt: string;
  trigger: 'recovery' | 'performance' | 'injury_safety' | 'consistency' | 'manual';
  title: string;
  summary: string;
  appliedAdjustment: string;
}

export interface PhysiqueAdaptiveSnapshot {
  statusLabel: 'Progressive Overload' | 'Balanced Progression' | 'Recovery Deload' | 'Consistency Rebuild';
  readinessScore: number | null;
  consistencyPct7d: number;
  sessionsCompleted7d: number;
  volumeDeltaSets: number;
  restDeltaSeconds: number;
  rationale: string;
  recommendedAction: string;
}

export interface PhysiqueAiSynthesis {
  generatedAt: string;
  programThesis: string;
  biomechanicalFocus: string;
  recoveryAndSafetyNote: string;
  nutritionSynergyNote: string;
  coachingCues: string[];
}

export interface PhysiqueBlueprintResult {
  config: PhysiqueGoalConfig;
  days: PhysiqueDaySplit[];
  nutrition: PhysiqueNutritionPlan;
  milestones: PhysiqueMilestoneRange[];
  adaptive: PhysiqueAdaptiveSnapshot;
  balanceAssessment: {
    balancedProgram: boolean;
    coverageNotes: string[];
    spotReductionNotice: string;
    injurySubstitutions: string[];
  };
  safetyDisclaimer: string;
  aiSynthesis: PhysiqueAiSynthesis | null;
  adaptationHistory: PhysiqueAdaptationEntry[];
  validationReport?: ContinuousValidationReport;
  nutritionValidation?: NutritionalValidationReport;
  safetyEvaluation?: SafetyScreeningEvaluation;
  updatedAt: string;
}

export interface StoredPhysiqueBlueprint {
  id: string;
  config: PhysiqueGoalConfig;
  exerciseSwaps: Record<string, string>;
  adaptationHistory: PhysiqueAdaptationEntry[];
  aiSynthesis: PhysiqueAiSynthesis | null;
  nutritionSyncedAt: string | null;
  updatedAt: string;
}
