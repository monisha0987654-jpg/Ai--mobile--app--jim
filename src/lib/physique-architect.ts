import {
  EXERCISE_BY_NAME,
  EXERCISE_DATABASE,
  type ExerciseSpec,
} from '@/lib/exercise-database';
import { BREATHING_BY_CATEGORY } from '@/lib/exercise-library';
import { resolveGoalProgrammingSpec } from '@/lib/goal-programming';
import { getMealsForDay } from '@/lib/nutrition-data';
import {
  computeUnifiedNutritionTargets,
  DEFAULT_AGE,
  DEFAULT_HEIGHT_CM,
  DEFAULT_WEIGHT_KG,
  resolveKetoCarbLimitG,
} from '@/lib/nutrition-targets';
import { validateNutritionPlan } from '@/lib/nutrition-validation';
import { evaluateSafetyScreening, normalizeSafetyScreening } from '@/lib/safety-screening';
import { validatePhysiqueSplitDays } from '@/lib/validation-engine';
import type { PersonalRecord } from '@/lib/storage';
import type { SafetyScreeningProfile } from '@/types/safety';
import type {
  AnatomicalMuscleId,
  BodyAreaKey,
  DesiredPhysiqueKey,
  ExerciseBiomechanicalProfile,
  InjuryFlagKey,
  PhysiqueAdaptationEntry,
  PhysiqueAdaptiveSnapshot,
  PhysiqueAiSynthesis,
  PhysiqueBlueprintResult,
  PhysiqueDaySplit,
  PhysiqueExerciseBlueprint,
  PhysiqueGoalConfig,
  PhysiqueMilestoneRange,
  PhysiqueNutritionPlan,
  StoredPhysiqueBlueprint,
} from '@/types/physique';
import type {
  DietaryPreference,
  FitnessLevel,
  Goal,
  Profile,
  ProgressEntry,
  RecoveryCheckin,
  TrainingLocation,
  Workout,
  WorkoutLog,
} from '@/types/database';

export const BODY_AREA_OPTIONS: {
  key: BodyAreaKey;
  label: string;
  anatomyHint: string;
  muscles: AnatomicalMuscleId[];
}[] = [
  { key: 'glutes', label: 'Glutes', anatomyHint: 'Gluteus maximus & medius shelf/hip power', muscles: ['glutes'] },
  { key: 'legs', label: 'Legs', anatomyHint: 'Quads, hamstrings, adductors & calves', muscles: ['legs'] },
  { key: 'back', label: 'Back', anatomyHint: 'Lats, rhomboids, traps & spinal erectors', muscles: ['back'] },
  { key: 'chest', label: 'Chest', anatomyHint: 'Sternal & clavicular pectoralis major', muscles: ['chest'] },
  { key: 'shoulders', label: 'Shoulders', anatomyHint: 'Anterior, lateral & posterior deltoids', muscles: ['shoulders'] },
  { key: 'arms', label: 'Arms', anatomyHint: 'Biceps brachii, triceps & forearm flexors', muscles: ['arms'] },
  { key: 'core', label: 'Core', anatomyHint: 'Rectus abdominis, obliques & transverse brace', muscles: ['core'] },
  {
    key: 'full_body',
    label: 'Full Body',
    anatomyHint: 'Integrated multi-joint strength & conditioning',
    muscles: ['chest', 'shoulders', 'back', 'arms', 'core', 'glutes', 'legs'],
  },
];

export const DESIRED_PHYSIQUE_OPTIONS: {
  key: DesiredPhysiqueKey;
  label: string;
  goalAlignment: Goal;
  summary: string;
  defaultAreas: BodyAreaKey[];
}[] = [
  {
    key: 'lean_athletic',
    label: 'Lean Athletic Definition',
    goalAlignment: 'body_recomposition',
    summary: 'Balanced muscle retention with metabolic conditioning and posture crispness.',
    defaultAreas: ['full_body', 'core', 'shoulders'],
  },
  {
    key: 'hypertrophy_v_taper',
    label: 'Hypertrophy & V-Taper',
    goalAlignment: 'muscle_gain',
    summary: 'Lat width, capped deltoids, upper-chest fullness, and proportional leg drive.',
    defaultAreas: ['back', 'shoulders', 'chest', 'arms'],
  },
  {
    key: 'glute_lower_sculpt',
    label: 'Glute & Lower-Body Sculpt',
    goalAlignment: 'glute_leg_development',
    summary: 'Posterior-chain hinge/squat bias balanced with core bracing and upper-back tone.',
    defaultAreas: ['glutes', 'legs', 'core', 'back'],
  },
  {
    key: 'functional_strength',
    label: 'Compound Power & Strength',
    goalAlignment: 'strength',
    summary: 'Heavy multi-joint neural efficiency across squat, hinge, press, and pull patterns.',
    defaultAreas: ['legs', 'back', 'chest', 'core'],
  },
  {
    key: 'recomposition',
    label: 'Fat Loss & Muscle Preservation',
    goalAlignment: 'fat_loss',
    summary: 'High-protein hypertrophy stimulus paired with joint-friendly energy expenditure.',
    defaultAreas: ['full_body', 'glutes', 'back', 'core'],
  },
  {
    key: 'athletic_agility',
    label: 'Athletic Performance & Power',
    goalAlignment: 'athletic_performance',
    summary: 'Explosive force production, unilateral deceleration control, and aerobic work capacity.',
    defaultAreas: ['legs', 'core', 'shoulders', 'full_body'],
  },
  {
    key: 'healthy_ageing_longevity',
    label: 'Healthy Ageing & Joint Longevity',
    goalAlignment: 'healthy_ageing',
    summary: 'Low-impact strength, postural balance, bone-loading hinges, and daily mobility.',
    defaultAreas: ['full_body', 'legs', 'back', 'core'],
  },
  {
    key: 'endurance_conditioning',
    label: 'Stamina & Work Capacity',
    goalAlignment: 'general_fitness',
    summary: 'Higher-density circuits, core endurance, and restorative joint mobility.',
    defaultAreas: ['full_body', 'legs', 'core'],
  },
];

export const INJURY_FLAG_OPTIONS: {
  key: InjuryFlagKey;
  label: string;
  guidance: string;
}[] = [
  {
    key: 'knee_sensitivity',
    label: 'Knee Sensitivity / Patellar Strain',
    guidance: 'Avoids deep plyometrics & forward-shearing lunges; favors hinges, bridges & controlled ROM.',
  },
  {
    key: 'lower_back_strain',
    label: 'Lower Back / Lumbar Tightness',
    guidance: 'Reduces axial spinal compression; prioritizes chest-supported rows, split stances & dead bugs.',
  },
  {
    key: 'shoulder_impingement',
    label: 'Shoulder Sensitivity / Overhead Limit',
    guidance: 'Swaps steep overhead & dip stresses for neutral presses, rows & band pull-aparts.',
  },
  {
    key: 'wrist_strain',
    label: 'Wrist Extension Strain',
    guidance: 'Minimizes sustained floor weight-bearing planks/push-ups or suggests neutral-grip holds.',
  },
  {
    key: 'high_impact_restricted',
    label: 'No Jumping / Low-Impact Only',
    guidance: 'Removes jump squats & burpees in favor of controlled strength & low-impact conditioning.',
  },
  {
    key: 'neck_tension',
    label: 'Cervical / Neck Tension',
    guidance: 'Avoids crunch-driven neck flexion and heavy upper-trap bar loading.',
  },
];

export const ANATOMICAL_MUSCLE_LABELS: Record<AnatomicalMuscleId, string> = {
  chest: 'Chest (Pectoralis Major)',
  shoulders: 'Shoulders (Deltoids)',
  back: 'Back (Lats, Traps & Erectors)',
  arms: 'Arms (Biceps & Triceps)',
  core: 'Core (Rectus & Obliques)',
  glutes: 'Glutes (Maximus & Medius)',
  legs: 'Legs (Quads, Hamstrings & Calves)',
};

export const EXERCISE_BIOMECHANICS: Record<string, ExerciseBiomechanicalProfile> = {
  'Goblet Squat': {
    exerciseName: 'Goblet Squat',
    movementPattern: 'squat',
    biomechanicsSummary:
      'Anteriorly counterbalanced knee-and-hip flexion encourages upright thoracic posture and deep quad/glute recruitment with low spinal shear.',
    jointLoadFlags: ['knee_sensitivity'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['core', 'back'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core', 'back'],
    progressionOption: 'Increase dumbbell/kettlebell load by 2–4 kg, add a 2s bottom pause, or transition to Barbell Squat.',
    suitableAlternatives: ['Bodyweight Squats', 'Leg Press Machine', 'Glute Bridge'],
  },
  'Barbell Squat': {
    exerciseName: 'Barbell Squat',
    movementPattern: 'squat',
    biomechanicsSummary:
      'High-force bilateral closed-chain triple extension across hips, knees, and ankles with axial core demand.',
    jointLoadFlags: ['knee_sensitivity', 'lower_back_strain', 'neck_tension'],
    recoveryHoursRequired: 72,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['back', 'core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['back', 'core'],
    progressionOption: 'Progress working weight by 2.5–5 kg once all sets hit the upper rep range with steady bar speed.',
    suitableAlternatives: ['Goblet Squat', 'Leg Press Machine', 'Bulgarian Split Squats'],
  },
  'Bodyweight Squats': {
    exerciseName: 'Bodyweight Squats',
    movementPattern: 'squat',
    biomechanicsSummary:
      'Low-external-load squat pattern developing knee tracking, ankle dorsiflexion, and foundational hip drive.',
    jointLoadFlags: [],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Slow the lowering tempo to 3 seconds or progress into Goblet Squat or Reverse Lunges.',
    suitableAlternatives: ['Goblet Squat', 'Glute Bridge', 'Reverse Lunges'],
  },
  'Bulgarian Split Squats': {
    exerciseName: 'Bulgarian Split Squats',
    movementPattern: 'lunge',
    biomechanicsSummary:
      'Unilateral rear-foot-elevated hip and knee flexion demanding high glute medius frontal-plane stabilization and quad torque.',
    jointLoadFlags: ['knee_sensitivity'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Hold heavier dumbbells at your sides or perform a 1.5-rep pulse at the bottom.',
    suitableAlternatives: ['Reverse Lunges', 'Walking Lunges', 'Glute Bridge'],
  },
  'Reverse Lunges': {
    exerciseName: 'Reverse Lunges',
    movementPattern: 'lunge',
    biomechanicsSummary:
      'Posterior step reduces anterior tibial shear compared to forward lunges while strongly loading glutes and quads.',
    jointLoadFlags: [],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Add dumbbells in a farmer carry or elevate the front foot on a low step for greater hip range.',
    suitableAlternatives: ['Walking Lunges', 'Bulgarian Split Squats', 'Glute Bridge'],
  },
  'Walking Lunges': {
    exerciseName: 'Walking Lunges',
    movementPattern: 'lunge',
    biomechanicsSummary:
      'Dynamic unilateral propulsion combining concentric hip extension with gait deceleration stability.',
    jointLoadFlags: ['knee_sensitivity'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Increase stride control with dumbbells or transition to Bulgarian Split Squats.',
    suitableAlternatives: ['Reverse Lunges', 'Goblet Squat', 'Glute Bridge'],
  },
  'Jump Squats': {
    exerciseName: 'Jump Squats',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'Plyometric stretch-shortening cycle power output targeting fast-twitch lower-body motor units.',
    jointLoadFlags: ['knee_sensitivity', 'lower_back_strain', 'high_impact_restricted'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes', 'full_body'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Focus on crisp stick-and-absorb landings with minimal ground contact time.',
    suitableAlternatives: ['Bodyweight Squats', 'Kettlebell Swing', 'Goblet Squat'],
  },
  'Squat Jumps': {
    exerciseName: 'Squat Jumps',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'Explosive concentric extension designed to raise heart rate and vertical lower-body power.',
    jointLoadFlags: ['knee_sensitivity', 'lower_back_strain', 'high_impact_restricted'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes', 'full_body'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Extend jump height slightly while keeping landing knees aligned over toes.',
    suitableAlternatives: ['Bodyweight Squats', 'Kettlebell Swing', 'Reverse Lunges'],
  },
  'Romanian Deadlift': {
    exerciseName: 'Romanian Deadlift',
    movementPattern: 'hinge',
    biomechanicsSummary:
      'Pure hip-hinge lengthening hamstrings under high eccentric tension while glutes and spinal erectors lock lumbar neutrality.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 72,
    primaryBodyAreas: ['glutes', 'legs'],
    secondaryBodyAreas: ['back', 'arms'],
    primaryMuscleIds: ['glutes', 'legs'],
    secondaryMuscleIds: ['back', 'arms'],
    progressionOption: 'Add 2.5–5 kg once you can pause smoothly at mid-shin without rounding your lower back.',
    suitableAlternatives: ['Glute Bridge', 'Kettlebell Swing', 'Superman Holds'],
  },
  'Kettlebell Swing': {
    exerciseName: 'Kettlebell Swing',
    movementPattern: 'hinge',
    biomechanicsSummary:
      'Ballistic posterior-chain hip snap coupling high glute/hamstring rate-of-force development with cardiovascular conditioning.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['glutes', 'legs', 'full_body'],
    secondaryBodyAreas: ['core', 'back', 'shoulders'],
    primaryMuscleIds: ['glutes', 'legs'],
    secondaryMuscleIds: ['core', 'back', 'shoulders'],
    progressionOption: 'Step up kettlebell weight by 4 kg or shift into crisp 20s EMOM power intervals.',
    suitableAlternatives: ['Glute Bridge', 'Romanian Deadlift', 'Bodyweight Squats'],
  },
  'Dumbbell Thrusters': {
    exerciseName: 'Dumbbell Thrusters',
    movementPattern: 'squat',
    biomechanicsSummary:
      'Compound squat-to-overhead-press kinetic chain transfer demanding total-body bracing and metabolic conditioning.',
    jointLoadFlags: ['knee_sensitivity', 'shoulder_impingement', 'lower_back_strain'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes', 'shoulders', 'full_body'],
    secondaryBodyAreas: ['arms', 'core'],
    primaryMuscleIds: ['legs', 'glutes', 'shoulders'],
    secondaryMuscleIds: ['arms', 'core'],
    progressionOption: 'Add 1–2 kg per dumbbell once breath control remains steady through 12 unbroken reps.',
    suitableAlternatives: ['Goblet Squat', 'Seated Dumbbell Press', 'Bodyweight Squats'],
  },
  'Glute Bridge': {
    exerciseName: 'Glute Bridge',
    movementPattern: 'hinge',
    biomechanicsSummary:
      'Low-spinal-load hip extension peak-loading the gluteus maximus at shortened end-range with minimal knee stress.',
    jointLoadFlags: [],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['glutes'],
    secondaryBodyAreas: ['legs', 'core'],
    primaryMuscleIds: ['glutes'],
    secondaryMuscleIds: ['legs', 'core'],
    progressionOption: 'Add a dumbbell across the hip crease, perform a 3s squeeze, or advance to single-leg bridges.',
    suitableAlternatives: ['Romanian Deadlift', 'Kettlebell Swing', 'Superman Holds'],
  },
  'Calf Raises': {
    exerciseName: 'Calf Raises',
    movementPattern: 'calf_ankle',
    biomechanicsSummary:
      'Ankle plantarflexion through full Achilles tendon stretch and peak gastrocnemius/soleus contraction.',
    jointLoadFlags: [],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs'],
    secondaryBodyAreas: ['legs'],
    primaryMuscleIds: ['legs'],
    secondaryMuscleIds: ['legs'],
    progressionOption: 'Switch to single-leg deficits on a step or hold a dumbbell on the working side.',
    suitableAlternatives: ['Bodyweight Squats', 'Walking Lunges', 'Glute Bridge'],
  },
  'Push-Ups': {
    exerciseName: 'Push-Ups',
    movementPattern: 'horizontal_push',
    biomechanicsSummary:
      'Closed-chain scapulohumeral horizontal press activating chest and triceps while demanding full anterior core stiffness.',
    jointLoadFlags: ['wrist_strain', 'shoulder_impingement'],
    recoveryHoursRequired: 36,
    primaryBodyAreas: ['chest', 'arms'],
    secondaryBodyAreas: ['shoulders', 'core'],
    primaryMuscleIds: ['chest', 'arms'],
    secondaryMuscleIds: ['shoulders', 'core'],
    progressionOption: 'Elevate feet into Decline Push-Ups or add a 2-second eccentric pause at chest height.',
    suitableAlternatives: ['Bench Press', 'Decline Push-Ups', 'Plank Hold'],
  },
  'Decline Push-Ups': {
    exerciseName: 'Decline Push-Ups',
    movementPattern: 'horizontal_push',
    biomechanicsSummary:
      'Elevated foot angle shifts load vector toward clavicular upper chest and anterior deltoids with heightened core demand.',
    jointLoadFlags: ['wrist_strain', 'shoulder_impingement'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['chest', 'shoulders'],
    secondaryBodyAreas: ['arms', 'core'],
    primaryMuscleIds: ['chest', 'shoulders'],
    secondaryMuscleIds: ['arms', 'core'],
    progressionOption: 'Increase tempo control or transition into Bench Press / Pike Push-Ups.',
    suitableAlternatives: ['Push-Ups', 'Bench Press', 'Pike Push-Ups'],
  },
  'Pike Push-Ups': {
    exerciseName: 'Pike Push-Ups',
    movementPattern: 'vertical_push',
    biomechanicsSummary:
      'Inverted closed-chain vertical press building overhead deltoid and triceps strength without dumbbells.',
    jointLoadFlags: ['shoulder_impingement', 'wrist_strain', 'neck_tension'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['shoulders', 'arms'],
    secondaryBodyAreas: ['back', 'core'],
    primaryMuscleIds: ['shoulders', 'arms'],
    secondaryMuscleIds: ['back', 'core'],
    progressionOption: 'Elevate toes on a low step to increase vertical torso angle safely.',
    suitableAlternatives: ['Seated Dumbbell Press', 'Overhead Press', 'Resistance Band Pull-Apart'],
  },
  'Bench Press': {
    exerciseName: 'Bench Press',
    movementPattern: 'horizontal_push',
    biomechanicsSummary:
      'High-stability supine horizontal press allowing maximal mechanical tension on sternal pecs, triceps, and anterior delts.',
    jointLoadFlags: ['shoulder_impingement', 'wrist_strain'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['chest', 'arms'],
    secondaryBodyAreas: ['shoulders'],
    primaryMuscleIds: ['chest', 'arms'],
    secondaryMuscleIds: ['shoulders'],
    progressionOption: 'Increase load by 2.5 kg when top reps are achieved with controlled chest touch and zero bounce.',
    suitableAlternatives: ['Push-Ups', 'Decline Push-Ups', 'Tricep Dips'],
  },
  'Overhead Press': {
    exerciseName: 'Overhead Press',
    movementPattern: 'vertical_push',
    biomechanicsSummary:
      'Standing vertical press developing overhead shoulder strength while requiring glute and abdominal bracing against lumbar hyperextension.',
    jointLoadFlags: ['shoulder_impingement', 'lower_back_strain', 'neck_tension'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['shoulders', 'arms'],
    secondaryBodyAreas: ['chest', 'core'],
    primaryMuscleIds: ['shoulders', 'arms'],
    secondaryMuscleIds: ['chest', 'core'],
    progressionOption: 'Add 1–2.5 kg or perform Seated Dumbbell Press for strict shoulder hypertrophy.',
    suitableAlternatives: ['Seated Dumbbell Press', 'Pike Push-Ups', 'Resistance Band Pull-Apart'],
  },
  'Seated Dumbbell Press': {
    exerciseName: 'Seated Dumbbell Press',
    movementPattern: 'vertical_push',
    biomechanicsSummary:
      'Seated back support stabilizes the spine while independent dumbbells allow natural scapular-plane overhead tracking.',
    jointLoadFlags: ['shoulder_impingement'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['shoulders', 'arms'],
    secondaryBodyAreas: ['chest', 'back'],
    primaryMuscleIds: ['shoulders', 'arms'],
    secondaryMuscleIds: ['chest', 'back'],
    progressionOption: 'Step up 1–2 kg per hand when 3 sets of 12 complete without lower-back arching.',
    suitableAlternatives: ['Overhead Press', 'Pike Push-Ups', 'Resistance Band Pull-Apart'],
  },
  'Tricep Dips': {
    exerciseName: 'Tricep Dips',
    movementPattern: 'horizontal_push',
    biomechanicsSummary:
      'Closed-chain elbow extension stressing all three triceps heads and lower chest through scapular depression.',
    jointLoadFlags: ['shoulder_impingement', 'wrist_strain'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['arms'],
    secondaryBodyAreas: ['shoulders', 'chest'],
    primaryMuscleIds: ['arms'],
    secondaryMuscleIds: ['shoulders', 'chest'],
    progressionOption: 'Extend legs farther out or switch from bench dips to parallel bar dips.',
    suitableAlternatives: ['Push-Ups', 'Bench Press', 'Dumbbell Bicep Curls'],
  },
  'Dumbbell Bicep Curls': {
    exerciseName: 'Dumbbell Bicep Curls',
    movementPattern: 'isolation_arm',
    biomechanicsSummary:
      'Targeted supinated elbow flexion isolating the biceps brachii and brachialis with minimal systemic fatigue.',
    jointLoadFlags: ['wrist_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['arms'],
    secondaryBodyAreas: ['arms'],
    primaryMuscleIds: ['arms'],
    secondaryMuscleIds: ['arms'],
    progressionOption: 'Add a 3-second controlled lowering phase or increase dumbbell weight by 1–2 kg.',
    suitableAlternatives: ['Pull-Up or Inverted Rows', 'Dumbbell Rows', 'Lat Pulldown'],
  },
  'Dumbbell Rows': {
    exerciseName: 'Dumbbell Rows',
    movementPattern: 'horizontal_pull',
    biomechanicsSummary:
      'Bench-supported unilateral pull drives high lat and rhomboid hypertrophy while unloading lumbar compression.',
    jointLoadFlags: [],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['back'],
    secondaryBodyAreas: ['arms', 'shoulders'],
    primaryMuscleIds: ['back'],
    secondaryMuscleIds: ['arms', 'shoulders'],
    progressionOption: 'Pull elbow toward hip pocket with a 1-second squeeze or increase dumbbell weight by 2 kg.',
    suitableAlternatives: ['Bent-Over Barbell Row', 'Lat Pulldown', 'Pull-Up or Inverted Rows'],
  },
  'Bent-Over Barbell Row': {
    exerciseName: 'Bent-Over Barbell Row',
    movementPattern: 'horizontal_pull',
    biomechanicsSummary:
      'Heavy bilateral hip-hinged pull pairing upper-back thickness with isometric posterior-chain bracing.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['back'],
    secondaryBodyAreas: ['shoulders', 'arms', 'core'],
    primaryMuscleIds: ['back'],
    secondaryMuscleIds: ['shoulders', 'arms', 'core'],
    progressionOption: 'Progress 2.5 kg once torso angle stays steady at ~45° through every repetition.',
    suitableAlternatives: ['Dumbbell Rows', 'Lat Pulldown', 'Pull-Up or Inverted Rows'],
  },
  'Renegade Rows': {
    exerciseName: 'Renegade Rows',
    movementPattern: 'horizontal_pull',
    biomechanicsSummary:
      'Single-arm row in a high plank simultaneously challenges lat retraction and anti-rotation oblique stiffness.',
    jointLoadFlags: ['wrist_strain', 'lower_back_strain', 'shoulder_impingement'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['back', 'core'],
    secondaryBodyAreas: ['shoulders', 'arms'],
    primaryMuscleIds: ['back', 'core'],
    secondaryMuscleIds: ['shoulders', 'arms'],
    progressionOption: 'Narrow foot stance slightly or slow the row cadence to eliminate hip sway.',
    suitableAlternatives: ['Dumbbell Rows', 'Dead Bug', 'Plank Hold'],
  },
  'Lat Pulldown': {
    exerciseName: 'Lat Pulldown',
    movementPattern: 'vertical_pull',
    biomechanicsSummary:
      'Open-chain vertical adduction/extension sculpting V-taper lat width with smooth adjustable resistance.',
    jointLoadFlags: [],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['back'],
    secondaryBodyAreas: ['arms', 'shoulders'],
    primaryMuscleIds: ['back'],
    secondaryMuscleIds: ['arms', 'shoulders'],
    progressionOption: 'Increase stack pin weight once 12 chest-touch reps feel smooth, or progress toward Pull-Ups.',
    suitableAlternatives: ['Pull-Up or Inverted Rows', 'Dumbbell Rows', 'Resistance Band Pull-Apart'],
  },
  'Pull-Up or Inverted Rows': {
    exerciseName: 'Pull-Up or Inverted Rows',
    movementPattern: 'vertical_pull',
    biomechanicsSummary:
      'Closed-chain relative bodyweight vertical pull scaling lat width, scapular depression, and grip strength.',
    jointLoadFlags: ['shoulder_impingement'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['back', 'arms'],
    secondaryBodyAreas: ['shoulders', 'core'],
    primaryMuscleIds: ['back', 'arms'],
    secondaryMuscleIds: ['shoulders', 'core'],
    progressionOption: 'Lower the inverted row angle or transition to strict unassisted chin/pull-ups.',
    suitableAlternatives: ['Lat Pulldown', 'Dumbbell Rows', 'Resistance Band Pull-Apart'],
  },
  'Hanging Leg Raises': {
    exerciseName: 'Hanging Leg Raises',
    movementPattern: 'core_stability',
    biomechanicsSummary:
      'Posterior pelvic tilt under bodyweight traction maximizes lower rectus abdominis recruitment while decompressing the spine.',
    jointLoadFlags: ['shoulder_impingement', 'lower_back_strain'],
    recoveryHoursRequired: 36,
    primaryBodyAreas: ['core'],
    secondaryBodyAreas: ['arms', 'legs'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['arms', 'legs'],
    progressionOption: 'Move from bent-knee raises to straight-leg raises with zero swing momentum.',
    suitableAlternatives: ['Dead Bug', 'Plank Hold', 'Bicycle Crunches'],
  },
  'Plank Hold': {
    exerciseName: 'Plank Hold',
    movementPattern: 'core_stability',
    biomechanicsSummary:
      'Isometric anti-extension bracing strengthening deep transverse abdominis and scapular protraction stability.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['core'],
    secondaryBodyAreas: ['shoulders', 'glutes'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['shoulders', 'glutes'],
    progressionOption: 'Extend quality braced holds to 45–60s or perform RKC plank tension squeezes.',
    suitableAlternatives: ['Dead Bug', 'Childs Pose', 'Plank to Push-Up'],
  },
  'Plank to Push-Up': {
    exerciseName: 'Plank to Push-Up',
    movementPattern: 'core_stability',
    biomechanicsSummary:
      'Alternating elbow-to-palm transition challenges anti-rotation trunk control alongside triceps and shoulder endurance.',
    jointLoadFlags: ['wrist_strain', 'shoulder_impingement'],
    recoveryHoursRequired: 36,
    primaryBodyAreas: ['core', 'arms', 'shoulders'],
    secondaryBodyAreas: ['chest'],
    primaryMuscleIds: ['core', 'arms', 'shoulders'],
    secondaryMuscleIds: ['chest'],
    progressionOption: 'Alternate leading arms evenly with zero hip wobble for 12–16 total transitions.',
    suitableAlternatives: ['Plank Hold', 'Dead Bug', 'Push-Ups'],
  },
  'Dead Bug': {
    exerciseName: 'Dead Bug',
    movementPattern: 'core_stability',
    biomechanicsSummary:
      'Supine contralateral limb extension trains deep anterior core bracing while keeping the lumbar spine completely neutral and supported.',
    jointLoadFlags: [],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['core'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Exhale fully on each extension and hold a light dumbbell overhead to increase anti-extension torque.',
    suitableAlternatives: ['Plank Hold', 'Bicycle Crunches', 'Glute Bridge'],
  },
  'Bicycle Crunches': {
    exerciseName: 'Bicycle Crunches',
    movementPattern: 'core_rotation',
    biomechanicsSummary:
      'Controlled contralateral thoracic rotation pairs oblique recruitment with hip-flexor pacing.',
    jointLoadFlags: ['neck_tension', 'lower_back_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['core'],
    secondaryBodyAreas: ['legs'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['legs'],
    progressionOption: 'Pause 1 second at each shoulder-to-knee rotation while keeping elbows wide.',
    suitableAlternatives: ['Dead Bug', 'Russian Twists', 'Plank Hold'],
  },
  'Russian Twists': {
    exerciseName: 'Russian Twists',
    movementPattern: 'core_rotation',
    biomechanicsSummary:
      'Seated rotational ribcage torque develops internal and external oblique endurance.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['core'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Add a light dumbbell or elevate heels 5 cm only if lumbar posture remains tall.',
    suitableAlternatives: ['Dead Bug', 'Plank Hold', 'Bicycle Crunches'],
  },
  'Mountain Climbers': {
    exerciseName: 'Mountain Climbers',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'Rapid alternating hip flexion against an isometric plank spikes cardiovascular output and anterior core stiffness.',
    jointLoadFlags: ['wrist_strain', 'shoulder_impingement'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['core', 'full_body'],
    secondaryBodyAreas: ['shoulders', 'legs'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['shoulders', 'legs'],
    progressionOption: 'Elevate hands on a bench for wrist comfort or increase tempo cleanly for 30–40s.',
    suitableAlternatives: ['High Knees', 'Dead Bug', 'Plank Hold'],
  },
  'High Knees': {
    exerciseName: 'High Knees',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'Upright rhythmic hip-flexor drive elevates VO2 demand while training elastic ankle stiffness.',
    jointLoadFlags: ['knee_sensitivity', 'high_impact_restricted'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs', 'full_body'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['legs'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Perform as 30s high-cadence intervals or slow marching high knees for low impact.',
    suitableAlternatives: ['Mountain Climbers', 'Jumping Jacks', 'Bodyweight Squats'],
  },
  'Jumping Jacks': {
    exerciseName: 'Jumping Jacks',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'Rhythmic scapular abduction and lateral hop warm-up increasing joint lubrication and aerobic heart rate.',
    jointLoadFlags: ['high_impact_restricted', 'knee_sensitivity', 'shoulder_impingement'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['full_body', 'shoulders'],
    secondaryBodyAreas: ['legs'],
    primaryMuscleIds: ['shoulders', 'legs'],
    secondaryMuscleIds: ['core'],
    progressionOption: 'Extend continuous rounds from 30s to 60s or substitute low-impact step jacks.',
    suitableAlternatives: ['High Knees', 'Bodyweight Squats', 'Resistance Band Pull-Apart'],
  },
  Burpees: {
    exerciseName: 'Burpees',
    movementPattern: 'conditioning',
    biomechanicsSummary:
      'High-output floor-to-jump transition testing systemic anaerobic capacity across chest, quads, and core.',
    jointLoadFlags: ['wrist_strain', 'knee_sensitivity', 'lower_back_strain', 'high_impact_restricted', 'shoulder_impingement'],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['full_body', 'legs', 'chest'],
    secondaryBodyAreas: ['core', 'shoulders'],
    primaryMuscleIds: ['legs', 'chest'],
    secondaryMuscleIds: ['core', 'shoulders'],
    progressionOption: 'Step back cleanly instead of jumping during fatigue, or increase pace for 40s blocks.',
    suitableAlternatives: ['Kettlebell Swing', 'Mountain Climbers', 'Bodyweight Squats'],
  },
  'Cat-Cow Stretch': {
    exerciseName: 'Cat-Cow Stretch',
    movementPattern: 'mobility',
    biomechanicsSummary:
      'Segmental spinal flexion and extension hydrates thoracic/lumbar discs and reduces axial stiffness.',
    jointLoadFlags: ['wrist_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['back', 'core'],
    secondaryBodyAreas: ['shoulders'],
    primaryMuscleIds: ['back', 'core'],
    secondaryMuscleIds: ['shoulders'],
    progressionOption: 'Pair each vertebral segment with a full 4-second nasal inhale and slow exhale.',
    suitableAlternatives: ['Childs Pose', 'Worlds Greatest Stretch', 'Dead Bug'],
  },
  'Childs Pose': {
    exerciseName: 'Childs Pose',
    movementPattern: 'mobility',
    biomechanicsSummary:
      'Passive lat lengthening and lumbar decompression lowering sympathetic nervous tone post-session.',
    jointLoadFlags: ['knee_sensitivity'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['back'],
    secondaryBodyAreas: ['glutes', 'shoulders'],
    primaryMuscleIds: ['back'],
    secondaryMuscleIds: ['glutes', 'shoulders'],
    progressionOption: 'Walk fingertips diagonally left and right to stretch each latissimus dorsi individually.',
    suitableAlternatives: ['Cat-Cow Stretch', 'Seated Forward Fold', 'Dead Bug'],
  },
  'Hip Flexor Stretch': {
    exerciseName: 'Hip Flexor Stretch',
    movementPattern: 'mobility',
    biomechanicsSummary:
      'Posterior pelvic tilt in half-kneeling stance lengthens tight psoas/rectus femoris to restore clean glute extension.',
    jointLoadFlags: ['knee_sensitivity'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs'],
    secondaryBodyAreas: ['glutes'],
    primaryMuscleIds: ['legs'],
    secondaryMuscleIds: ['glutes'],
    progressionOption: 'Place a folded towel under the trailing knee and gently squeeze the trailing glute.',
    suitableAlternatives: ['Worlds Greatest Stretch', 'Glute Bridge', 'Seated Forward Fold'],
  },
  'Seated Forward Fold': {
    exerciseName: 'Seated Forward Fold',
    movementPattern: 'mobility',
    biomechanicsSummary:
      'Hinged posterior-chain stretch targeting hamstring compliance and gentle lower-back unloading.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs', 'back'],
    secondaryBodyAreas: ['legs'],
    primaryMuscleIds: ['legs', 'back'],
    secondaryMuscleIds: ['legs'],
    progressionOption: 'Bend knees slightly first to hinge from the hips rather than rounding the mid-back.',
    suitableAlternatives: ['Worlds Greatest Stretch', 'Childs Pose', 'Hip Flexor Stretch'],
  },
  'Worlds Greatest Stretch': {
    exerciseName: 'Worlds Greatest Stretch',
    movementPattern: 'mobility',
    biomechanicsSummary:
      'Multi-planar hip flexor stretch + hamstring lengthening + thoracic rotation preparing all major joints for lifting.',
    jointLoadFlags: ['wrist_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['legs', 'back', 'full_body'],
    secondaryBodyAreas: ['shoulders', 'glutes'],
    primaryMuscleIds: ['legs', 'back'],
    secondaryMuscleIds: ['shoulders', 'glutes'],
    progressionOption: 'Hold the open thoracic rotation for 2 deep diaphragmatic breaths per side.',
    suitableAlternatives: ['Cat-Cow Stretch', 'Hip Flexor Stretch', 'Childs Pose'],
  },
  'Superman Holds': {
    exerciseName: 'Superman Holds',
    movementPattern: 'hinge',
    biomechanicsSummary:
      'Prone posterior-chain isometric activation strengthening spinal erectors, lower traps, and glutes without weights.',
    jointLoadFlags: ['lower_back_strain'],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['back', 'glutes'],
    secondaryBodyAreas: ['shoulders'],
    primaryMuscleIds: ['back', 'glutes'],
    secondaryMuscleIds: ['shoulders'],
    progressionOption: 'Lift chest only slightly while driving thumbs upward into a Y-T-W scapular squeeze.',
    suitableAlternatives: ['Glute Bridge', 'Resistance Band Pull-Apart', 'Childs Pose'],
  },
  'Resistance Band Pull-Apart': {
    exerciseName: 'Resistance Band Pull-Apart',
    movementPattern: 'horizontal_pull',
    biomechanicsSummary:
      'Constant-tension horizontal abduction strengthening rear deltoids, rhomboids, and mid-traps for shoulder health.',
    jointLoadFlags: [],
    recoveryHoursRequired: 24,
    primaryBodyAreas: ['shoulders', 'back'],
    secondaryBodyAreas: ['arms'],
    primaryMuscleIds: ['shoulders', 'back'],
    secondaryMuscleIds: ['arms'],
    progressionOption: 'Choke hands closer together on the band or add a 2-second peak scapular squeeze.',
    suitableAlternatives: ['Dumbbell Rows', 'Lat Pulldown', 'Superman Holds'],
  },
  'Leg Press Machine': {
    exerciseName: 'Leg Press Machine',
    movementPattern: 'squat',
    biomechanicsSummary:
      'Back-supported closed-chain quad and glute press permitting heavy lower-body overload with zero spinal axial load.',
    jointLoadFlags: [],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['legs', 'glutes'],
    secondaryBodyAreas: ['legs'],
    primaryMuscleIds: ['legs', 'glutes'],
    secondaryMuscleIds: ['legs'],
    progressionOption: 'Place feet slightly higher for extra glute bias or add 5–10 kg cleanly per microcycle.',
    suitableAlternatives: ['Goblet Squat', 'Glute Bridge', 'Reverse Lunges'],
  },
};

export function getExerciseBiomechanics(name: string): ExerciseBiomechanicalProfile {
  const mapped = EXERCISE_BIOMECHANICS[name];
  if (mapped) return mapped;
  return {
    exerciseName: name,
    movementPattern: 'conditioning',
    biomechanicsSummary: 'Controlled multi-joint movement targeting balanced muscular tension and posture.',
    jointLoadFlags: [],
    recoveryHoursRequired: 48,
    primaryBodyAreas: ['full_body'],
    secondaryBodyAreas: ['core'],
    primaryMuscleIds: ['core'],
    secondaryMuscleIds: ['legs'],
    progressionOption: 'Progress controlled repetitions before adding external resistance.',
    suitableAlternatives: ['Bodyweight Squats', 'Glute Bridge', 'Dead Bug'],
  };
}

export function buildDefaultPhysiqueConfig(
  profile: Profile,
  progressEntries: ProgressEntry[] = [],
): PhysiqueGoalConfig {
  const latestProgress = progressEntries[progressEntries.length - 1];
  const currentWeight = latestProgress?.weight_kg ?? profile.weight_kg ?? 74;
  const currentBf = latestProgress?.body_fat_pct ?? null;
  const currentWaist = latestProgress?.waist_cm ?? null;
  const currentChest = latestProgress?.chest_cm ?? null;

  const goal = (profile.goal || 'body_recomposition') as Goal;
  const age = profile.age ?? 28;
  const desiredPhysique: DesiredPhysiqueKey =
    goal === 'muscle_gain'
      ? 'hypertrophy_v_taper'
      : goal === 'strength'
      ? 'functional_strength'
      : goal === 'fat_loss'
      ? 'recomposition'
      : goal === 'glute_leg_development'
      ? 'glute_lower_sculpt'
      : goal === 'athletic_performance'
      ? 'athletic_agility'
      : goal === 'healthy_ageing'
      ? 'healthy_ageing_longevity'
      : goal === 'general_fitness'
      ? 'endurance_conditioning'
      : 'lean_athletic';

  const preset = DESIRED_PHYSIQUE_OPTIONS.find(o => o.key === desiredPhysique) ?? DESIRED_PHYSIQUE_OPTIONS[0];
  const fitnessLevel = (['beginner', 'intermediate', 'advanced'].includes(profile.fitness_level)
    ? profile.fitness_level
    : 'intermediate') as FitnessLevel;

  const targetWeightDelta =
    goal === 'fat_loss' ? -4.5 : goal === 'muscle_gain' ? 3.0 : goal === 'body_recomposition' ? -1.5 : 0;

  return {
    desiredPhysique,
    primaryGoal: goal,
    fitnessLevel,
    trainingDaysPerWeek: Math.min(6, Math.max(2, profile.training_days_per_week || 4)),
    sessionDurationMin: Math.min(90, Math.max(25, profile.workout_duration_min || 45)),
    trainingLocation: (profile.training_location === 'home' ? 'home' : 'gym') as TrainingLocation,
    trainingExperienceMonths: fitnessLevel === 'beginner' ? 3 : fitnessLevel === 'advanced' ? 30 : 12,
    availableEquipment:
      profile.available_equipment?.length > 0
        ? profile.available_equipment
        : profile.training_location === 'home'
        ? ['bodyweight', 'dumbbells', 'mat', 'band']
        : ['bodyweight', 'barbell', 'dumbbells', 'bench', 'pullup_bar', 'machine'],
    targetBodyAreas: [...preset.defaultAreas],
    injuriesAndRestrictions: age >= 60 || goal === 'healthy_ageing' ? ['high_impact_restricted'] : [],
    customRestrictionNotes: '',
    targetMeasurements: {
      weightKg: Math.round((currentWeight + targetWeightDelta) * 10) / 10,
      bodyFatPct:
        currentBf !== null
          ? Math.max(10, Math.round((currentBf + (goal === 'fat_loss' || goal === 'body_recomposition' ? -3.2 : -1.0)) * 10) / 10)
          : null,
      waistCm:
        currentWaist !== null
          ? Math.max(60, Math.round((currentWaist + (goal === 'fat_loss' ? -4 : -2)) * 10) / 10)
          : null,
      chestCm:
        currentChest !== null
          ? Math.round((currentChest + (goal === 'muscle_gain' ? 2.5 : 0.5)) * 10) / 10
          : null,
    },
    dietaryPreference: (profile.dietary_preference || 'balanced') as DietaryPreference,
  };
}

export function isExerciseAvailableForConfig(
  spec: ExerciseSpec,
  config: PhysiqueGoalConfig,
): boolean {
  const tags = spec.equipmentTags.map(t => t.toLowerCase());
  if (tags.includes('bodyweight') || tags.includes('mat')) return true;

  const userEquip = new Set(config.availableEquipment.map(e => e.toLowerCase()));
  if (config.trainingLocation === 'gym') {
    userEquip.add('bodyweight');
    userEquip.add('mat');
    if (userEquip.has('dumbbells') || userEquip.has('barbell') || userEquip.has('bench')) {
      return tags.some(t => userEquip.has(t) || t === 'machine' || t === 'cable' || t === 'band');
    }
    return true;
  }

  // Home workout strict equipment filter
  return tags.some(t => userEquip.has(t));
}

export function isExerciseJointSafe(
  spec: ExerciseSpec,
  injuries: InjuryFlagKey[],
  customNotes: string,
): { safe: boolean; conflictReasons: string[] } {
  const bio = getExerciseBiomechanics(spec.name);
  const conflictReasons: string[] = [];

  for (const inj of injuries) {
    if (bio.jointLoadFlags.includes(inj)) {
      const label = INJURY_FLAG_OPTIONS.find(o => o.key === inj)?.label ?? inj;
      conflictReasons.push(label);
    }
  }

  const note = customNotes.toLowerCase();
  if (note) {
    if ((note.includes('knee') || note.includes('acl') || note.includes('meniscus')) && bio.jointLoadFlags.includes('knee_sensitivity')) {
      conflictReasons.push('Knee restriction note');
    }
    if ((note.includes('back') || note.includes('lumbar') || note.includes('disc') || note.includes('sciatica')) && bio.jointLoadFlags.includes('lower_back_strain')) {
      conflictReasons.push('Back restriction note');
    }
    if ((note.includes('shoulder') || note.includes('rotator')) && bio.jointLoadFlags.includes('shoulder_impingement')) {
      conflictReasons.push('Shoulder restriction note');
    }
    if ((note.includes('wrist') || note.includes('carpal')) && bio.jointLoadFlags.includes('wrist_strain')) {
      conflictReasons.push('Wrist restriction note');
    }
    if ((note.includes('jump') || note.includes('impact') || note.includes('ankle')) && bio.jointLoadFlags.includes('high_impact_restricted')) {
      conflictReasons.push('Low-impact restriction');
    }
  }

  return {
    safe: conflictReasons.length === 0,
    conflictReasons: [...new Set(conflictReasons)],
  };
}

export function getExercisesForBodyArea(area: BodyAreaKey): ExerciseSpec[] {
  if (area === 'full_body') return EXERCISE_DATABASE;
  return EXERCISE_DATABASE.filter(ex => {
    const bio = getExerciseBiomechanics(ex.name);
    return bio.primaryBodyAreas.includes(area) || bio.secondaryBodyAreas.includes(area);
  });
}

export function getExercisesForAnatomicalMuscle(muscleId: AnatomicalMuscleId): ExerciseSpec[] {
  return EXERCISE_DATABASE.filter(ex => {
    const bio = getExerciseBiomechanics(ex.name);
    return bio.primaryMuscleIds.includes(muscleId) || bio.secondaryMuscleIds.includes(muscleId);
  });
}

export function evaluateAdaptiveSignals(
  workoutLogs: WorkoutLog[],
  personalRecords: PersonalRecord[],
  recoveryCheckins: RecoveryCheckin[],
  targetDaysPerWeek: number,
): PhysiqueAdaptiveSnapshot {
  const latestRecovery = recoveryCheckins[0]?.recovery_score ?? null;
  const recent7dLogs = workoutLogs.filter(
    l => Date.now() - new Date(l.completed_at).getTime() <= 7 * 86400000,
  );
  const activeDays7d = new Set(recent7dLogs.map(l => l.completed_at.slice(0, 10))).size;
  const consistencyPct7d = Math.min(
    100,
    Math.round((activeDays7d / Math.max(1, targetDaysPerWeek)) * 100),
  );
  const lastFeedback = workoutLogs.find(l => l.difficulty_feedback)?.difficulty_feedback ?? null;
  const avgCompletion =
    recent7dLogs.length > 0
      ? Math.round(
          recent7dLogs.reduce((acc, l) => acc + (l.completion_pct ?? 100), 0) / recent7dLogs.length,
        )
      : 0;

  if (
    (latestRecovery !== null && latestRecovery < 52) ||
    lastFeedback === 'very_hard'
  ) {
    return {
      statusLabel: 'Recovery Deload',
      readinessScore: latestRecovery,
      consistencyPct7d,
      sessionsCompleted7d: recent7dLogs.length,
      volumeDeltaSets: -1,
      restDeltaSeconds: 20,
      rationale:
        latestRecovery !== null && latestRecovery < 52
          ? `Readiness is ${latestRecovery}%, so compound working sets are trimmed by 1 set with +20s rest to prevent accumulated fatigue.`
          : 'Recent "Very Hard" session RPE triggered a protective volume trim (-1 set) and extended rest intervals.',
      recommendedAction: 'Keep 2–3 reps in reserve (RIR 3) today and prioritize sleep + hydration.',
    };
  }

  if (
    consistencyPct7d >= 75 &&
    (lastFeedback === 'easy' || (avgCompletion >= 90 && personalRecords.length >= 2)) &&
    (latestRecovery === null || latestRecovery >= 72)
  ) {
    return {
      statusLabel: 'Progressive Overload',
      readinessScore: latestRecovery,
      consistencyPct7d,
      sessionsCompleted7d: recent7dLogs.length,
      volumeDeltaSets: 1,
      restDeltaSeconds: 0,
      rationale: `Strong 7-day consistency (${consistencyPct7d}%) with solid recovery signals allows +1 working set on priority focus lifts.`,
      recommendedAction: 'Aim for +1–2 reps or +2.5 kg load on primary compounds while preserving clean tempo.',
    };
  }

  if (workoutLogs.length > 0 && consistencyPct7d < 50) {
    return {
      statusLabel: 'Consistency Rebuild',
      readinessScore: latestRecovery,
      consistencyPct7d,
      sessionsCompleted7d: recent7dLogs.length,
      volumeDeltaSets: 0,
      restDeltaSeconds: 0,
      rationale:
        'Workout frequency dipped recently; volume holds steady at sustainable joint-friendly sets so adherence rebounds cleanly.',
      recommendedAction: 'Lock in your next two planned sessions before increasing weight or set volume.',
    };
  }

  return {
    statusLabel: 'Balanced Progression',
    readinessScore: latestRecovery,
    consistencyPct7d,
    sessionsCompleted7d: recent7dLogs.length,
    volumeDeltaSets: 0,
    restDeltaSeconds: 0,
    rationale:
      'Recovery, logged effort, and weekly adherence are well aligned for steady double-progression training.',
    recommendedAction: 'Match prescribed sets & rest periods cleanly and log RPE after each workout.',
  };
}

interface DayTemplate {
  title: string;
  focusLabel: string;
  targetMuscles: AnatomicalMuscleId[];
  desiredPatterns: { area: BodyAreaKey; roleNote: string }[];
  recoveryWindowNote: string;
}

function buildSplitTemplates(config: PhysiqueGoalConfig): DayTemplate[] {
  const days = Math.min(6, Math.max(2, config.trainingDaysPerWeek));
  const areas = new Set(config.targetBodyAreas);
  const lowerBias = areas.has('glutes') || areas.has('legs') || config.desiredPhysique === 'glute_lower_sculpt';
  const upperBias =
    areas.has('back') ||
    areas.has('chest') ||
    areas.has('shoulders') ||
    areas.has('arms') ||
    config.desiredPhysique === 'hypertrophy_v_taper';

  if (days === 2) {
    return [
      {
        title: 'Day 1 · Full Body Foundation A',
        focusLabel: lowerBias ? 'Lower Strength + Push Balance' : 'Compound Push & Hinge',
        targetMuscles: ['legs', 'glutes', 'chest', 'back', 'core'],
        desiredPatterns: [
          { area: 'legs', roleNote: 'Primary knee-dominant compound' },
          { area: 'chest', roleNote: 'Horizontal push mechanics' },
          { area: 'back', roleNote: 'Antagonist scapular pull balance' },
          { area: 'glutes', roleNote: 'Posterior-chain hip extension' },
          { area: 'core', roleNote: 'Anti-extension trunk stability' },
        ],
        recoveryWindowNote: 'Allow 48–72 hours before Day 2 for full systemic recovery.',
      },
      {
        title: 'Day 2 · Full Body Foundation B',
        focusLabel: upperBias ? 'Upper Sculpt + Glute Hinge' : 'Posterior Chain & Overhead',
        targetMuscles: ['glutes', 'back', 'shoulders', 'arms', 'core'],
        desiredPatterns: [
          { area: 'glutes', roleNote: 'Primary hip hinge or unilateral drive' },
          { area: 'back', roleNote: 'Vertical V-taper pulling' },
          { area: 'shoulders', roleNote: 'Overhead/deltoid alignment' },
          { area: 'arms', roleNote: 'Direct elbow flexion/extension balance' },
          { area: 'core', roleNote: 'Rotational / postural endurance' },
        ],
        recoveryWindowNote: 'Include light walking or 10 min mobility between training days.',
      },
    ];
  }

  if (days === 3) {
    return [
      {
        title: 'Day 1 · Lower Power & Glutes',
        focusLabel: 'Squat, Lunge & Posterior Chain',
        targetMuscles: ['glutes', 'legs', 'core'],
        desiredPatterns: [
          { area: 'legs', roleNote: 'Quad & hip compound foundation' },
          { area: 'glutes', roleNote: 'Glute peak hip extension' },
          { area: 'legs', roleNote: 'Unilateral leg stability' },
          { area: 'core', roleNote: 'Deep spinal stabilization' },
          { area: 'full_body', roleNote: 'Low-fatigue finisher / mobility' },
        ],
        recoveryWindowNote: '48h recovery for quads/glutes before next lower session.',
      },
      {
        title: 'Day 2 · Upper Push & Back Balance',
        focusLabel: 'Chest, Shoulders, Lats & Arms',
        targetMuscles: ['chest', 'back', 'shoulders', 'arms'],
        desiredPatterns: [
          { area: 'chest', roleNote: 'Primary horizontal press' },
          { area: 'back', roleNote: 'Horizontal pull balance' },
          { area: 'shoulders', roleNote: 'Deltoid vertical/rear balance' },
          { area: 'back', roleNote: 'Vertical pull / scapular health' },
          { area: 'arms', roleNote: 'Superset arm finisher' },
        ],
        recoveryWindowNote: 'Balances pushing tension 1:1 with upper-back pulling.',
      },
      {
        title: 'Day 3 · Total Body Sculpt & Conditioning',
        focusLabel: lowerBias ? 'Glute/Core Emphasis + Athletic Flow' : 'Athletic Hypertrophy & Core',
        targetMuscles: ['glutes', 'back', 'shoulders', 'core', 'legs'],
        desiredPatterns: [
          { area: 'glutes', roleNote: 'Posterior hip hinge drive' },
          { area: 'shoulders', roleNote: 'Medial/anterior shoulder work' },
          { area: 'back', roleNote: 'Postural upper-back endurance' },
          { area: 'core', roleNote: 'Dynamic trunk endurance' },
          { area: 'full_body', roleNote: 'Conditioning / recovery mobility' },
        ],
        recoveryWindowNote: 'Finish with thoracic & hip mobility before weekend recovery.',
      },
    ];
  }

  if (days === 4) {
    return [
      {
        title: 'Day 1 · Lower Body & Glute Architecture',
        focusLabel: 'Quad + Glute Compound Mechanics',
        targetMuscles: ['legs', 'glutes', 'core'],
        desiredPatterns: [
          { area: 'legs', roleNote: 'Knee-dominant compound lift' },
          { area: 'glutes', roleNote: 'Glute & hamstring hinge' },
          { area: 'glutes', roleNote: 'Unilateral glute stabilizer' },
          { area: 'legs', roleNote: 'Calf & ankle support' },
          { area: 'core', roleNote: 'Anterior core brace' },
        ],
        recoveryWindowNote: '48–72h before Day 3 lower-body work.',
      },
      {
        title: 'Day 2 · Upper Body Push & Pull',
        focusLabel: 'Chest, Back, Shoulders & Arms',
        targetMuscles: ['chest', 'back', 'shoulders', 'arms'],
        desiredPatterns: [
          { area: 'chest', roleNote: 'Primary horizontal chest press' },
          { area: 'back', roleNote: 'Balanced upper-back row' },
          { area: 'shoulders', roleNote: 'Vertical deltoid press' },
          { area: 'shoulders', roleNote: 'Rear-delt postural balance' },
          { area: 'arms', roleNote: 'Biceps / triceps finish' },
        ],
        recoveryWindowNote: '48h upper-body recovery before Day 4.',
      },
      {
        title: 'Day 3 · Posterior Chain, Glutes & Core',
        focusLabel: 'Glutes, Hamstrings & Trunk',
        targetMuscles: ['glutes', 'legs', 'core', 'back'],
        desiredPatterns: [
          { area: 'glutes', roleNote: 'Shortened-range glute load' },
          { area: 'legs', roleNote: 'Lunge / split-stance pattern' },
          { area: 'back', roleNote: 'Spinal erector & upper back' },
          { area: 'core', roleNote: 'Rotational / lower-abs control' },
          { area: 'full_body', roleNote: 'Hip flexor & hamstring mobility' },
        ],
        recoveryWindowNote: 'Low spinal compression recovery pacing.',
      },
      {
        title: 'Day 4 · Upper V-Taper & Conditioning',
        focusLabel: 'Lats, Delts, Arms & Engine',
        targetMuscles: ['back', 'shoulders', 'arms', 'chest', 'core'],
        desiredPatterns: [
          { area: 'back', roleNote: 'Lat width vertical pull' },
          { area: 'chest', roleNote: 'Upper-chest press variation' },
          { area: 'shoulders', roleNote: 'Deltoid cap & rear-delt pair' },
          { area: 'arms', roleNote: 'Focused arm hypertrophy' },
          { area: 'full_body', roleNote: 'Metabolic conditioning finish' },
        ],
        recoveryWindowNote: 'Followed by full rest day for systemic supercompensation.',
      },
    ];
  }

  // 5 or 6 days
  const base5: DayTemplate[] = [
    {
      title: 'Day 1 · Push (Chest, Shoulders & Triceps)',
      focusLabel: 'Pec & Deltoid Hypertrophy',
      targetMuscles: ['chest', 'shoulders', 'arms'],
      desiredPatterns: [
        { area: 'chest', roleNote: 'Primary chest press' },
        { area: 'shoulders', roleNote: 'Overhead press pattern' },
        { area: 'chest', roleNote: 'Upper-chest incline/decline angle' },
        { area: 'arms', roleNote: 'Triceps extension load' },
        { area: 'core', roleNote: 'Anterior core finisher' },
      ],
      recoveryWindowNote: '48h before next heavy push session.',
    },
    {
      title: 'Day 2 · Pull (Back Width, Rear Delts & Biceps)',
      focusLabel: 'Lats, Rhomboids & Elbow Flexors',
      targetMuscles: ['back', 'shoulders', 'arms'],
      desiredPatterns: [
        { area: 'back', roleNote: 'Vertical lat pull' },
        { area: 'back', roleNote: 'Horizontal row thickness' },
        { area: 'shoulders', roleNote: 'Rear-delt postural health' },
        { area: 'arms', roleNote: 'Biceps isolation work' },
        { area: 'back', roleNote: 'Scapular & lumbar decompress stretch' },
      ],
      recoveryWindowNote: 'Protects shoulder capsule posture after Push day.',
    },
    {
      title: 'Day 3 · Lower Quad & Glute Power',
      focusLabel: 'Squat & Unilateral Knee Extension',
      targetMuscles: ['legs', 'glutes', 'core'],
      desiredPatterns: [
        { area: 'legs', roleNote: 'Primary squat mechanics' },
        { area: 'legs', roleNote: 'Single-leg stability lunge' },
        { area: 'glutes', roleNote: 'Glute bridge lock-out' },
        { area: 'legs', roleNote: 'Calves & ankle power' },
        { area: 'core', roleNote: 'Anti-extension brace' },
      ],
      recoveryWindowNote: '72h before next quad-dominant loading.',
    },
    {
      title: 'Day 4 · Upper Balance & Core Engine',
      focusLabel: 'Delts, Upper Back & Conditioning',
      targetMuscles: ['shoulders', 'back', 'core', 'chest'],
      desiredPatterns: [
        { area: 'shoulders', roleNote: 'Seated shoulder control' },
        { area: 'back', roleNote: 'Dumbbell or band pull balance' },
        { area: 'core', roleNote: 'Oblique & rotational work' },
        { area: 'full_body', roleNote: 'Athletic conditioning block' },
        { area: 'core', roleNote: 'Thoracic spine mobility' },
      ],
      recoveryWindowNote: 'Active structural day keeping joint fatigue modest.',
    },
    {
      title: 'Day 5 · Posterior Chain (Glutes & Hamstrings)',
      focusLabel: 'Hip Hinge, Glute Shelf & Core',
      targetMuscles: ['glutes', 'legs', 'back', 'core'],
      desiredPatterns: [
        { area: 'glutes', roleNote: 'Primary hinge / hamstring load' },
        { area: 'glutes', roleNote: 'Ballistic or isometric glute drive' },
        { area: 'legs', roleNote: 'Reverse lunge finisher' },
        { area: 'back', roleNote: 'Spinal erector endurance' },
        { area: 'full_body', roleNote: 'Hip flexor release' },
      ],
      recoveryWindowNote: 'Follow with weekend mobility or active walking.',
    },
  ];

  if (days === 6) {
    base5.push({
      title: 'Day 6 · Conditioning, Arms & Mobility',
      focusLabel: 'Metabolic Polish & Weak-Point Focus',
      targetMuscles: ['arms', 'core', 'back', 'legs'],
      desiredPatterns: [
        { area: 'arms', roleNote: 'Controlled arm pump' },
        { area: 'core', roleNote: 'Trunk stability circuit' },
        { area: 'full_body', roleNote: 'Joint-safe conditioning' },
        { area: 'back', roleNote: 'Rear-delt/posture pull' },
        { area: 'full_body', roleNote: 'Deep recovery stretch sequence' },
      ],
      recoveryWindowNote: 'Dedicated restorative day follows on Day 7.',
    });
  }

  return base5;
}

function buildPrescriptionParams(
  spec: ExerciseSpec,
  config: PhysiqueGoalConfig,
  adaptive: PhysiqueAdaptiveSnapshot,
  isTargetFocus: boolean,
  age = 28,
): { sets: number; reps: string; restSeconds: number; restLabel: string; targetRpe: string } {
  const bio = getExerciseBiomechanics(spec.name);
  const goalSpec = resolveGoalProgrammingSpec(config.primaryGoal, age);
  const isMobilityOrCardio = spec.category === 'mobility' || spec.category === 'cardio';

  let baseSets = config.fitnessLevel === 'beginner' ? 3 : config.fitnessLevel === 'advanced' ? 4 : 3;
  if (isTargetFocus && !isMobilityOrCardio && config.fitnessLevel !== 'beginner') {
    baseSets = 4;
  }
  if (isMobilityOrCardio) baseSets = 2;

  const adaptedSets = Math.max(
    2,
    Math.min(5, baseSets + (isMobilityOrCardio ? 0 : adaptive.volumeDeltaSets)),
  );

  let reps = goalSpec.repRangeCompound;
  let restSeconds = goalSpec.restCompoundSec;
  let targetRpe = goalSpec.rpeRange;

  if (spec.category === 'mobility') {
    reps = '45 sec / side';
    restSeconds = 20;
    targetRpe = 'RPE 3 (Gentle Stretch)';
  } else if (spec.category === 'cardio') {
    reps = goalSpec.goalKey === 'athletic_performance' ? '30–40 sec crisp work' : '35–40 sec steady pace';
    restSeconds = 30;
    targetRpe = goalSpec.goalKey === 'healthy_ageing' ? 'RPE 6.5 (Joint-Friendly)' : 'RPE 7.5 (Steady Effort)';
  } else if (bio.movementPattern === 'core_stability' || bio.movementPattern === 'core_rotation') {
    reps = spec.name === 'Plank Hold' ? '35–50 sec hold' : '12–16 reps';
    restSeconds = 45;
    targetRpe = 'RPE 7.5 (Controlled Brace)';
  } else if (
    bio.movementPattern === 'isolation_arm' ||
    bio.movementPattern === 'calf_ankle'
  ) {
    reps = goalSpec.repRangeAccessory;
    restSeconds = goalSpec.restAccessorySec;
  } else if (goalSpec.goalKey === 'strength') {
    reps = config.fitnessLevel === 'beginner' ? '6–8 reps' : goalSpec.repRangeCompound;
    restSeconds = Math.max(120, goalSpec.restCompoundSec);
  } else if (config.fitnessLevel === 'beginner') {
    reps = '8–12 controlled reps';
    restSeconds = Math.max(60, goalSpec.restCompoundSec);
  }

  if (adaptive.statusLabel === 'Recovery Deload' && spec.category !== 'mobility') {
    targetRpe = 'RPE 6.5 (Deload)';
  }

  restSeconds = Math.max(20, restSeconds + (isMobilityOrCardio ? 0 : adaptive.restDeltaSeconds));

  return {
    sets: adaptedSets,
    reps,
    restSeconds,
    restLabel: `${restSeconds} sec`,
    targetRpe,
  };
}

function scoreCandidateExercise(
  spec: ExerciseSpec,
  targetSlotArea: BodyAreaKey,
  config: PhysiqueGoalConfig,
  usedRecently: Set<string>,
): number {
  const bio = getExerciseBiomechanics(spec.name);
  let score = 0;

  if (bio.primaryBodyAreas.includes(targetSlotArea)) score += 35;
  else if (bio.secondaryBodyAreas.includes(targetSlotArea)) score += 16;

  // Favor exercises overlapping user's selected focus areas
  for (const userArea of config.targetBodyAreas) {
    if (userArea === 'full_body') {
      if (spec.category !== 'mobility') score += 6;
    } else if (bio.primaryBodyAreas.includes(userArea)) {
      score += 14;
    } else if (bio.secondaryBodyAreas.includes(userArea)) {
      score += 5;
    }
  }

  // Experience & difficulty appropriateness
  if (config.fitnessLevel === 'beginner') {
    if (spec.difficulty === 'Beginner') score += 14;
    if (spec.difficulty === 'Advanced') score -= 35;
  } else if (config.fitnessLevel === 'intermediate') {
    if (spec.difficulty === 'Intermediate') score += 10;
    if (spec.difficulty === 'Beginner') score += 6;
  } else {
    if (spec.difficulty === 'Advanced' || spec.difficulty === 'Intermediate') score += 12;
  }

  // Prefer resistance over pure mobility unless requested
  if (targetSlotArea !== 'full_body' && spec.category === 'mobility') score -= 22;
  if (usedRecently.has(spec.name)) score -= 40;
  if (spec.existingVideo.videoUrl) score += 3;

  return score;
}

export function buildBlueprintExercise(
  spec: ExerciseSpec,
  slotId: string,
  roleReason: string,
  config: PhysiqueGoalConfig,
  adaptive: PhysiqueAdaptiveSnapshot,
  injuryAdapted: boolean,
  age = 28,
): PhysiqueExerciseBlueprint {
  const bio = getExerciseBiomechanics(spec.name);
  const isTargetFocus =
    config.targetBodyAreas.includes('full_body') ||
    bio.primaryBodyAreas.some(a => config.targetBodyAreas.includes(a));

  const rx = buildPrescriptionParams(spec, config, adaptive, isTargetFocus, age);

  const safeAlternatives = bio.suitableAlternatives.filter(altName => {
    const altSpec = EXERCISE_BY_NAME[altName];
    if (!altSpec) return false;
    return (
      isExerciseAvailableForConfig(altSpec, config) &&
      isExerciseJointSafe(altSpec, config.injuriesAndRestrictions, config.customRestrictionNotes).safe
    );
  });

  const fallbackAlternatives =
    safeAlternatives.length > 0
      ? safeAlternatives
      : EXERCISE_DATABASE.filter(
          candidate =>
            candidate.name !== spec.name &&
            candidate.category === spec.category &&
            isExerciseAvailableForConfig(candidate, config) &&
            isExerciseJointSafe(candidate, config.injuriesAndRestrictions, config.customRestrictionNotes).safe,
        )
          .slice(0, 3)
          .map(c => c.name);

  return {
    id: slotId,
    exerciseName: spec.name,
    category: spec.category,
    movementPattern: bio.movementPattern,
    biomechanicsSummary: bio.biomechanicsSummary,
    primaryMuscles: spec.primaryMuscles,
    secondaryMuscles: spec.secondaryMuscles,
    primaryMuscleIds: bio.primaryMuscleIds,
    secondaryMuscleIds: bio.secondaryMuscleIds,
    sets: rx.sets,
    reps: rx.reps,
    restSeconds: rx.restSeconds,
    restLabel: rx.restLabel,
    targetRpe: rx.targetRpe,
    recoveryHoursRequired: bio.recoveryHoursRequired,
    startingPosture: spec.startingPosture,
    breathingCue: BREATHING_BY_CATEGORY[spec.category] ?? 'Exhale on effort, inhale cleanly on the return.',
    executionSteps: spec.movementSequence,
    commonMistakes: spec.mistakes,
    safetyNotes: spec.safety,
    regressionOption:
      spec.beginnerModification ??
      spec.equipmentFreeAlternative ??
      'Reduce working range slightly and pause 1 second before pressing.',
    progressionOption: bio.progressionOption,
    suitableAlternatives: fallbackAlternatives.slice(0, 3),
    selectionReason: roleReason,
    injuryAdapted,
  };
}

export function computeConnectedNutritionPlan(
  profile: Profile,
  config: PhysiqueGoalConfig,
  progressEntries: ProgressEntry[],
  safetyScreening: SafetyScreeningProfile | null = null,
): PhysiqueNutritionPlan {
  const latestWeight =
    progressEntries[progressEntries.length - 1]?.weight_kg ?? profile.weight_kg ?? DEFAULT_WEIGHT_KG;
  const profileDefaultDays = Math.min(6, Math.max(2, profile.training_days_per_week || 4));
  const activityFromDays =
    config.trainingDaysPerWeek >= 5
      ? 'active'
      : config.trainingDaysPerWeek >= 3
      ? 'moderate'
      : 'light';
  const derivedActivity =
    config.trainingDaysPerWeek !== profileDefaultDays
      ? activityFromDays
      : profile.daily_activity || activityFromDays;

  const normalizedScreening = normalizeSafetyScreening(safetyScreening, profile.food_preferences ?? []);
  const unified = computeUnifiedNutritionTargets({
    profile: {
      ...profile,
      weight_kg: latestWeight,
      height_cm: profile.height_cm ?? DEFAULT_HEIGHT_CM,
      age: profile.age ?? DEFAULT_AGE,
    },
    safetyScreening: normalizedScreening,
    weightKgOverride: latestWeight,
    activityOverride: derivedActivity,
    goalOverride: config.primaryGoal,
    dietaryPreferenceOverride: config.dietaryPreference,
    trainingDaysOverride: config.trainingDaysPerWeek,
  });

  const {
    caloriesTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
    fiberTargetG,
    waterTargetMl,
    calorieTargetRange,
    proteinTargetRange,
    deficitsCapped,
    ketoCarbLimitG,
  } = unified;

  const calMin = calorieTargetRange.min;
  const calMax = calorieTargetRange.max;
  const calorieStrategyLabel = deficitsCapped
    ? 'Clinically gated maintenance target — calorie deficit disabled pending medical/dietitian clearance'
    : config.dietaryPreference === 'keto' && ketoCarbLimitG !== null
    ? `Ketogenic target (${calMin}–${calMax} kcal · ≤${ketoCarbLimitG}g carbs/day · ${proteinRangeLabel(proteinTargetRange)})`
    : config.primaryGoal === 'fat_loss'
    ? `Moderate sustainable deficit (${calMin}–${calMax} kcal) with protein protection (${proteinTargetRange.min}–${proteinTargetRange.max}g)`
    : config.primaryGoal === 'muscle_gain' || config.primaryGoal === 'glute_leg_development'
    ? `Controlled hypertrophy surplus (${calMin}–${calMax} kcal) · ${proteinRangeLabel(proteinTargetRange)}`
    : config.primaryGoal === 'strength'
    ? `Strength performance range (${calMin}–${calMax} kcal) supporting neural drive & glycogen replenishment`
    : config.primaryGoal === 'healthy_ageing'
    ? `PROT-AGE longevity nutrition (${calMin}–${calMax} kcal) · ${proteinTargetRange.min}–${proteinTargetRange.max}g protein/day`
    : `Maintenance / recomposition (${calMin}–${calMax} kcal) · ${proteinTargetRange.note}`;

  const isVeg = config.dietaryPreference === 'vegetarian' || config.dietaryPreference === 'vegan';
  const preWorkoutGuidance =
    config.dietaryPreference === 'keto'
      ? `60–90 min pre-training: Light protein + electrolytes or 1/2 avocado (keep carbs within ≤${ketoCarbLimitG ?? 50}g daily cap).`
      : isVeg
      ? '60–90 min pre-training: Oats or banana + soaked seeds/roasted chana (~25–35g slow carbs).'
      : '60–90 min pre-training: Toast, banana, or oats paired with light protein (~25–35g carbs).';
  const postWorkoutGuidance =
    config.dietaryPreference === 'keto'
      ? `Within 2 hours post-session: Aim for ${Math.round(proteinTargetG * 0.28)}g protein (paneer bhurji, eggs, fish/chicken tikka) with low-carb greens.`
      : config.dietaryPreference === 'vegan'
      ? `Within 2 hours post-session: Aim for ${Math.round(proteinTargetG * 0.28)}g plant protein (tofu/tempeh/lentils + rice).`
      : config.dietaryPreference === 'vegetarian'
      ? `Within 2 hours post-session: Aim for ${Math.round(proteinTargetG * 0.28)}g protein (paneer bhurji, moong dal chilla, Greek curd, or whey).`
      : `Within 2 hours post-session: Aim for ${Math.round(proteinTargetG * 0.28)}g complete protein (eggs, chicken/fish, paneer, or whey) + complex carbs.`;

  return {
    caloriesTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
    fiberTargetG,
    waterTargetMl,
    calorieStrategyLabel,
    preWorkoutGuidance,
    postWorkoutGuidance,
  };
}

function proteinRangeLabel(range: { min: number; max: number }): string {
  return `${range.min}–${range.max}g protein`;
}

export function computeRealisticMilestones(
  profile: Profile,
  config: PhysiqueGoalConfig,
  progressEntries: ProgressEntry[],
  consistencyPct: number,
): PhysiqueMilestoneRange[] {
  const latest = progressEntries[progressEntries.length - 1];
  const startWeight = latest?.weight_kg ?? profile.weight_kg ?? 74;
  const milestones: PhysiqueMilestoneRange[] = [];

  if (config.targetMeasurements.weightKg !== null) {
    const targetWeight = config.targetMeasurements.weightKg;
    const diff = Math.abs(targetWeight - startWeight);
    if (diff >= 0.4) {
      const rateFastKgPerWk = config.primaryGoal === 'fat_loss' ? 0.55 : 0.35;
      const rateSlowKgPerWk = config.primaryGoal === 'fat_loss' ? 0.25 : 0.16;
      const minW = Math.max(4, Math.round(diff / rateFastKgPerWk));
      const maxW = Math.max(minW + 3, Math.round(diff / rateSlowKgPerWk));
      milestones.push({
        metric: 'Body Weight Trajectory',
        startingLabel: `${startWeight.toFixed(1)} kg`,
        targetLabel: `${targetWeight.toFixed(1)} kg`,
        estimatedWeeksMin: minW,
        estimatedWeeksMax: maxW,
        weeklyPaceNote:
          config.primaryGoal === 'fat_loss'
            ? 'Safe estimate: 0.25–0.55 kg/wk'
            : 'Lean gain estimate: 0.16–0.35 kg/wk',
        uncertaintyNote:
          'Natural water fluctuations, glycogen shifts, and stress alter weekly scale readings. Range widens if weekly adherence < 75%.',
      });
    }
  }

  if (config.targetMeasurements.waistCm !== null) {
    const startWaist = latest?.waist_cm ?? 84;
    const targetWaist = config.targetMeasurements.waistCm;
    const diffCm = Math.abs(targetWaist - startWaist);
    if (diffCm >= 0.5) {
      const minW = Math.max(4, Math.round(diffCm / 0.5));
      const maxW = Math.max(minW + 4, Math.round(diffCm / 0.22));
      milestones.push({
        metric: 'Waist Circumference Trend',
        startingLabel: `${startWaist.toFixed(1)} cm`,
        targetLabel: `${targetWaist.toFixed(1)} cm`,
        estimatedWeeksMin: minW,
        estimatedWeeksMax: maxW,
        weeklyPaceNote: 'Systemic composition pace: ~0.2–0.5 cm/wk',
        uncertaintyNote:
          'Waist changes reflect overall body fat distribution and digestive hydration rather than spot-targeted ab exercises.',
      });
    }
  }

  // Strength & neural adaptation milestone always shown cleanly
  const consistencyBonus = consistencyPct >= 75 ? 0 : 2;
  milestones.push({
    metric: 'Neuromuscular Strength & Form Mastery',
    startingLabel: `${config.fitnessLevel.charAt(0).toUpperCase() + config.fitnessLevel.slice(1)} baseline`,
    targetLabel: '+10–20% working load / cleaner RPE',
    estimatedWeeksMin: 6 + consistencyBonus,
    estimatedWeeksMax: 12 + consistencyBonus,
    weeklyPaceNote: `${config.trainingDaysPerWeek} sessions/wk progressive overload`,
    uncertaintyNote:
      'Individual recovery capacity, sleep quality, and protein consistency drive visible tissue adaptation timelines.',
  });

  return milestones;
}

export function generatePhysiqueBlueprint(params: {
  profile: Profile;
  config: PhysiqueGoalConfig;
  workoutLogs: WorkoutLog[];
  recoveryCheckins: RecoveryCheckin[];
  progressEntries: ProgressEntry[];
  personalRecords: PersonalRecord[];
  exerciseSwaps?: Record<string, string>;
  aiSynthesis?: PhysiqueAiSynthesis | null;
  adaptationHistory?: PhysiqueAdaptationEntry[];
  safetyScreening?: SafetyScreeningProfile | null;
}): PhysiqueBlueprintResult {
  const {
    profile,
    config,
    workoutLogs,
    recoveryCheckins,
    progressEntries,
    personalRecords,
    exerciseSwaps = {},
    aiSynthesis = null,
    adaptationHistory = [],
  } = params;

  const age = profile.age ?? 28;
  const screening = normalizeSafetyScreening(params.safetyScreening, profile.food_preferences ?? []);
  const safetyEvaluation = evaluateSafetyScreening(screening, profile, config.injuriesAndRestrictions);
  const effectiveInjuries: InjuryFlagKey[] = Array.from(
    new Set([
      ...config.injuriesAndRestrictions,
      ...(age >= 60 || config.primaryGoal === 'healthy_ageing'
        ? (['high_impact_restricted'] as InjuryFlagKey[])
        : []),
    ]),
  );

  const adaptive = evaluateAdaptiveSignals(
    workoutLogs,
    personalRecords,
    recoveryCheckins,
    config.trainingDaysPerWeek,
  );

  const templates = buildSplitTemplates(config);
  const usedInSplit = new Set<string>();
  const injurySubstitutions: string[] = [];

  const rawDays: PhysiqueDaySplit[] = templates.map((tpl, dayIdx) => {
    const usedToday = new Set<string>();
    const exercises: PhysiqueExerciseBlueprint[] = [];
    const maxExercisesForBudget =
      config.sessionDurationMin <= 30 ? 4 : config.sessionDurationMin >= 60 ? 6 : 5;

    for (let slotIdx = 0; slotIdx < Math.min(maxExercisesForBudget, tpl.desiredPatterns.length); slotIdx++) {
      const slot = tpl.desiredPatterns[slotIdx];
      const slotId = `d${dayIdx + 1}_s${slotIdx + 1}`;
      const requestedSwap = exerciseSwaps[slotId];

      let chosen: ExerciseSpec | undefined;
      let injuryAdapted = false;

      if (requestedSwap && EXERCISE_BY_NAME[requestedSwap]) {
        const swapSpec = EXERCISE_BY_NAME[requestedSwap];
        const safeCheck = isExerciseJointSafe(
          swapSpec,
          effectiveInjuries,
          config.customRestrictionNotes,
        );
        if (safeCheck.safe) {
          chosen = swapSpec;
        }
      }

      if (!chosen) {
        const rankedAll = [...EXERCISE_DATABASE]
          .filter(
            spec =>
              !usedToday.has(spec.name) &&
              isExerciseAvailableForConfig(spec, config) &&
              !(config.fitnessLevel === 'beginner' && spec.difficulty === 'Advanced'),
          )
          .sort(
            (a, b) =>
              scoreCandidateExercise(b, slot.area, config, usedInSplit) -
              scoreCandidateExercise(a, slot.area, config, usedInSplit),
          );

        const safeRanked = rankedAll.filter(
          spec =>
            isExerciseJointSafe(
              spec,
              effectiveInjuries,
              config.customRestrictionNotes,
            ).safe,
        );

        chosen = safeRanked[0] ?? rankedAll[0] ?? EXERCISE_DATABASE[0];

        const topIdeal = rankedAll[0];
        if (topIdeal && chosen && topIdeal.name !== chosen.name) {
          const reason = isExerciseJointSafe(
            topIdeal,
            effectiveInjuries,
            config.customRestrictionNotes,
          );
          if (!reason.safe) {
            injuryAdapted = true;
            injurySubstitutions.push(
              `Substituted ${chosen.name} instead of ${topIdeal.name} (${reason.conflictReasons.join(', ')})`,
            );
          }
        }
      }

      if (chosen) {
        usedToday.add(chosen.name);
        usedInSplit.add(chosen.name);
        exercises.push(
          buildBlueprintExercise(
            chosen,
            slotId,
            slot.roleNote,
            config,
            adaptive,
            injuryAdapted,
            age,
          ),
        );
      }
    }

    const estMin = Math.max(
      20,
      Math.round(
        exercises.reduce((sum, ex) => sum + ex.sets * (1.2 + ex.restSeconds / 60), 4),
      ),
    );

    const uniqueTargets = Array.from(
      new Set(exercises.flatMap(ex => ex.primaryMuscleIds)),
    );

    return {
      dayNumber: dayIdx + 1,
      dayTitle: tpl.title,
      focusLabel: tpl.focusLabel,
      estimatedMinutes: estMin,
      targetMuscles: uniqueTargets.length > 0 ? uniqueTargets : tpl.targetMuscles,
      recoveryWindowNote: tpl.recoveryWindowNote,
      exercises,
    };
  });

  const validatedSplit = validatePhysiqueSplitDays({
    days: rawDays,
    profile,
    fitnessLevel: config.fitnessLevel,
    goal: config.primaryGoal,
    availableEquipment: config.availableEquipment,
    injuries: effectiveInjuries,
    workoutLogs,
    recoveryCheckins,
    safetyScreening: screening,
  });
  const days = validatedSplit.days;

  const nutrition = computeConnectedNutritionPlan(profile, config, progressEntries, screening);
  const combinedPrefs = [...(profile.food_preferences ?? []), ...screening.allergiesAndIntolerances];
  const latestWeight =
    progressEntries[progressEntries.length - 1]?.weight_kg ?? profile.weight_kg ?? DEFAULT_WEIGHT_KG;
  const derivedActivity =
    config.trainingDaysPerWeek >= 5
      ? 'active'
      : config.trainingDaysPerWeek >= 3
      ? 'moderate'
      : profile.daily_activity || 'light';
  const ketoLimit = resolveKetoCarbLimitG(
    config.dietaryPreference,
    combinedPrefs,
    profile.keto_carb_limit_g ?? null,
  );
  const baselineMeals = getMealsForDay({
    dietaryPreference: config.dietaryPreference,
    foodPreferences: combinedPrefs,
    dayIndex: 0,
    goal: config.primaryGoal,
    caloriesTarget: nutrition.caloriesTarget,
    proteinTargetG: nutrition.proteinTargetG,
    dailyCarbLimitG: ketoLimit,
  });
  const nutritionValidationResult = validateNutritionPlan({
    meals: baselineMeals,
    profile: {
      ...profile,
      weight_kg: latestWeight,
      daily_activity: derivedActivity,
      training_days_per_week: config.trainingDaysPerWeek,
      goal: config.primaryGoal,
      dietary_preference: config.dietaryPreference,
      food_preferences: combinedPrefs,
    },
    caloriesTarget: nutrition.caloriesTarget,
    proteinTargetG: nutrition.proteinTargetG,
    safetyScreening: screening,
  });

  const milestones = computeRealisticMilestones(
    profile,
    config,
    progressEntries,
    adaptive.consistencyPct7d,
  );

  // Structural & antagonist balance check
  const allMuscleCoverage = new Set(days.flatMap(d => d.targetMuscles));
  const coverageNotes: string[] = [];
  if (allMuscleCoverage.has('chest') && allMuscleCoverage.has('back')) {
    coverageNotes.push('Push and pull torque are balanced to protect shoulder posture.');
  }
  if (allMuscleCoverage.has('glutes') && allMuscleCoverage.has('legs')) {
    coverageNotes.push('Knee-dominant squats and posterior-chain hinges share lower-body workload.');
  }
  if (config.targetBodyAreas.length === 1 && config.targetBodyAreas[0] !== 'full_body') {
    const focusLabel =
      BODY_AREA_OPTIONS.find(o => o.key === config.targetBodyAreas[0])?.label ?? 'Selected area';
    coverageNotes.push(
      `${focusLabel} receives priority set volume while preserving opposing stabilizer muscles to prevent imbalances.`,
    );
  }

  return {
    config,
    days,
    nutrition,
    milestones,
    adaptive,
    balanceAssessment: {
      balancedProgram: allMuscleCoverage.size >= 4,
      coverageNotes,
      spotReductionNotice:
        'Muscle groups can be selectively strengthened and sculpted, while body-fat reduction always occurs systemically across your body through overall nutrition, movement, and recovery.',
      injurySubstitutions: [...new Set([...injurySubstitutions, ...validatedSplit.report.remediationsApplied])],
    },
    safetyDisclaimer:
      'Physique projections and timelines are realistic evidence-based estimates with individual variability — never guaranteed outcomes or medical prescriptions. Stop immediately and consult a clinician if you experience sharp joint pain, dizziness, or chest discomfort.',
    aiSynthesis,
    adaptationHistory,
    validationReport: validatedSplit.report,
    nutritionValidation: nutritionValidationResult.report,
    safetyEvaluation,
    updatedAt: new Date().toISOString(),
  };
}

export function blueprintDayToWorkout(
  day: PhysiqueDaySplit,
  config: PhysiqueGoalConfig,
): Workout {
  return {
    id: `architect-d${day.dayNumber}-${config.desiredPhysique}`,
    name: `Physique Architect · ${day.dayTitle}`,
    type: config.primaryGoal === 'fat_loss' ? 'conditioning' : 'hypertrophy',
    description: `${day.focusLabel} · ${day.recoveryWindowNote}`,
    duration_min: day.estimatedMinutes,
    difficulty: config.fitnessLevel,
    equipment: config.availableEquipment,
    location: config.trainingLocation,
    goal_category: config.primaryGoal,
    exercises: day.exercises.map(ex => ({
      name: ex.exerciseName,
      sets: ex.sets,
      reps: ex.reps,
      rest: ex.restLabel,
      category: ex.category,
      muscle_groups: ex.primaryMuscles,
      difficulty: config.fitnessLevel,
      instructions: ex.executionSteps,
    })),
    is_rescue: false,
    rescue_duration_min: null,
    created_at: new Date().toISOString(),
  };
}

export function createInitialStoredBlueprint(
  profile: Profile,
  progressEntries: ProgressEntry[] = [],
): StoredPhysiqueBlueprint {
  return {
    id: 'active',
    config: buildDefaultPhysiqueConfig(profile, progressEntries),
    exerciseSwaps: {},
    adaptationHistory: [],
    aiSynthesis: null,
    nutritionSyncedAt: null,
    updatedAt: new Date().toISOString(),
  };
}
