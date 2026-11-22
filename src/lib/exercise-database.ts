import type { ExerciseVideo } from '@/lib/exercise-library';

export type AnimationPatternKey =
  | 'squat_barbell'
  | 'squat_goblet'
  | 'squat_bodyweight'
  | 'squat_jump'
  | 'split_squat'
  | 'lunge_reverse'
  | 'lunge_walking'
  | 'rdl_hinge'
  | 'kb_swing'
  | 'thruster'
  | 'glute_bridge'
  | 'calf_raise'
  | 'pushup_standard'
  | 'pushup_decline'
  | 'pushup_pike'
  | 'bench_press'
  | 'overhead_press'
  | 'seated_db_press'
  | 'tricep_dips'
  | 'bicep_curl'
  | 'db_row'
  | 'barbell_row'
  | 'renegade_row'
  | 'lat_pulldown'
  | 'pullup'
  | 'hanging_leg_raise'
  | 'plank_hold'
  | 'plank_to_pushup'
  | 'dead_bug'
  | 'bicycle_crunch'
  | 'russian_twist'
  | 'mountain_climber'
  | 'high_knees'
  | 'jumping_jacks'
  | 'burpee'
  | 'cat_cow'
  | 'childs_pose'
  | 'hip_flexor_stretch'
  | 'seated_forward_fold'
  | 'worlds_greatest_stretch'
  | 'superman_hold'
  | 'band_pull_apart'
  | 'leg_press';

export type EquipmentPropType =
  | 'none'
  | 'barbell'
  | 'dumbbells'
  | 'kettlebell'
  | 'bench'
  | 'pullup_bar'
  | 'machine'
  | 'band'
  | 'mat';

export type VideoAdminStatus =
  | 'existing_video'
  | 'animated_3d'
  | 'custom_video'
  | 'awaiting_review'
  | 'broken'
  | 'rejected';

export interface ExerciseVideoAdminRecord {
  status?: VideoAdminStatus;
  customVideoUrl?: string | null;
  linkCheckStatus?: 'unchecked' | 'ok' | 'rate_limited' | 'error';
  linkHttpStatus?: number | null;
  briefValidated?: boolean;
  validatedPromptBrief?: string | null;
  biomechanicalFlags?: string[];
  updatedAt?: string;
}

export interface ExerciseSpec {
  id: string;
  name: string;
  isOriginalLibraryItem: boolean;
  duplicateNote?: string;
  category: 'lower_body' | 'upper_body' | 'core' | 'cardio' | 'mobility';
  muscleTags: string[];
  equipmentTags: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  requiredEquipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prescription: string;
  startingPosture: string;
  movementSequence: string[];
  recommendedViews: ('Front View' | 'Side View' | '3/4 Studio View')[];
  animationPattern: AnimationPatternKey;
  equipmentProp: EquipmentPropType;
  mistakes: string[];
  safety: string;
  beginnerModification: string | null;
  equipmentFreeAlternative: string | null;
  existingVideo: ExerciseVideo;
}

const COMMONS = 'Wikimedia Commons';
const CC_BY_3 = 'CC BY 3.0';
const NO_VIDEO: ExerciseVideo = {
  videoUrl: null,
  thumbnailUrl: null,
  videoSource: null,
  attribution: null,
};

export const EXISTING_EXERCISE_VIDEOS: Record<string, ExerciseVideo> = {
  'Goblet Squat': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/9/93/Kettlebell_Racked_Squats_%28side_view%29.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Kettlebell_Racked_Squats_%28side_view%29.webm/960px--Kettlebell_Racked_Squats_%28side_view%29.webm.jpg',
    videoSource: COMMONS,
    attribution:
      'CC BY-SA 4.0 · "Kettlebell Racked Squats (side view)" by Taco Fleur (Cavemantraining)',
  },
  'Barbell Squat': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/5/5c/Squat_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Squat_-_exercise_demonstration_video.webm/960px--Squat_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Squat - exercise demonstration video"`,
  },
  'Bench Press': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/d/df/Bench_press_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Bench_press_-_exercise_demonstration_video.webm/960px--Bench_press_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Bench press - exercise demonstration video"`,
  },
  'Bent-Over Barbell Row': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/b/b2/Bent-over_row_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Bent-over_row_-_exercise_demonstration_video.webm/960px--Bent-over_row_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Bent-over row - exercise demonstration video"`,
  },
  'Pull-Up or Inverted Rows': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/1/15/Pull-ups_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Pull-ups_-_exercise_demonstration_video.webm/960px--Pull-ups_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Pull-ups - exercise demonstration video"`,
  },
  'Overhead Press': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/6/69/Shoulder_press_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Shoulder_press_-_exercise_demonstration_video.webm/960px--Shoulder_press_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Shoulder press - exercise demonstration video"`,
  },
  'Push-Ups': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/9/98/Interval_Push-ups.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Interval_Push-ups.webm/500px--Interval_Push-ups.webm.jpg',
    videoSource: COMMONS,
    attribution:
      'CC BY-SA 4.0 · "Interval Push-ups" by Taco Fleur (Cavemantraining)',
  },
  Burpees: {
    videoUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a2/Burpee_How_To.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Burpee_How_To.webm/960px--Burpee_How_To.webm.jpg',
    videoSource: COMMONS,
    attribution: 'CC BY-SA 3.0 · "Burpee How To"',
  },
};

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

type RawExerciseInput = Omit<ExerciseSpec, 'id' | 'existingVideo'>;

const RAW_EXERCISES: RawExerciseInput[] = [
  {
    name: 'Goblet Squat',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Core'],
    equipmentTags: ['Dumbbell', 'Kettlebell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Core', 'Upper Back'],
    requiredEquipment: 'Dumbbell or Kettlebell',
    difficulty: 'Beginner',
    prescription: '4 sets × 10–12 reps',
    startingPosture: 'Stand shoulder-width apart cradling weight vertically at sternum height.',
    movementSequence: [
      'Brace core and draw hips back while knees track over mid-foot.',
      'Descend until thighs reach parallel with upright thoracic posture.',
      'Drive through full foot pressure back to tall hip lockout.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'squat_goblet',
    equipmentProp: 'kettlebell',
    mistakes: ['Heels lifting off the floor', 'Knees caving inward'],
    safety: 'Stop if you feel sharp knee or back pain.',
    beginnerModification: 'Squat to a bench or box for a shallower range.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Barbell Squat',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Core'],
    equipmentTags: ['Barbell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Spinal Erectors', 'Core'],
    requiredEquipment: 'Barbell & Squat Rack',
    difficulty: 'Intermediate',
    prescription: '4 sets × 6–8 reps',
    startingPosture: 'Barbell centered across upper traps with feet rooted outside shoulder width.',
    movementSequence: [
      'Take a diaphragmatic breath and brace ribs toward pelvis.',
      'Lower hips cleanly to crease below knee while maintaining neutral bar path over mid-foot.',
      'Drive forcefully upward without shifting onto toes.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'squat_barbell',
    equipmentProp: 'barbell',
    mistakes: ['Rounding the lower back', 'Bouncing out of the bottom'],
    safety: 'Use a squat rack with safety pins set just below the bottom position.',
    beginnerModification: 'Use Goblet Squat with dumbbells first.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Bodyweight Squats',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Calves', 'Core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    startingPosture: 'Stand tall with toes angled 10–15° outward and arms ready to counterbalance.',
    movementSequence: [
      'Initiate simultaneously at hips and knees while extending arms forward.',
      'Descend with heels planted until thighs approach parallel.',
      'Push floor away and squeeze glutes cleanly at standing.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'squat_bodyweight',
    equipmentProp: 'none',
    mistakes: ['Knees caving inward', 'Leaning too far forward'],
    safety: 'Keep heels planted and stop if you feel joint pain.',
    beginnerModification: 'Hold a chair or wall for balance.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Bulgarian Split Squats',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Gluteus Maximus'],
    secondaryMuscles: ['Gluteus Medius', 'Core'],
    requiredEquipment: 'Dumbbells & Bench',
    difficulty: 'Advanced',
    prescription: '4 sets × 10 each leg',
    startingPosture: 'Rear foot elevated softly on bench laces-down; front foot two shoe-lengths ahead.',
    movementSequence: [
      'Hinge slightly forward at torso while lowering rear knee toward floor.',
      'Keep front knee aligned vertically over ankle/mid-foot.',
      'Press through front heel and glute to full upright extension.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'split_squat',
    equipmentProp: 'dumbbells',
    mistakes: ['Front foot too close to the bench', 'Torso leaning too far forward'],
    safety: 'Hold a wall or rack for balance and keep the back foot light.',
    beginnerModification: 'Use Reverse Lunges with both feet on the floor.',
    equipmentFreeAlternative: 'Reverse Lunges',
  },
  {
    name: 'Reverse Lunges',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Stabilizers'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 10 each',
    startingPosture: 'Feet hip-width apart with torso tall and hands on hips or holding dumbbells.',
    movementSequence: [
      'Step one leg straight back onto the ball of the foot.',
      'Lower until both knees approach 90° without colliding hard on floor.',
      'Drive through front heel to return to start stance.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'lunge_reverse',
    equipmentProp: 'none',
    mistakes: ['Front knee past the toes', 'Losing balance side to side'],
    safety: 'Step back gently and keep your torso upright.',
    beginnerModification: 'Hold a wall for balance or shorten the step.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Walking Lunges',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10 each side',
    startingPosture: 'Stand tall holding dumbbells at sides along a clear training lane.',
    movementSequence: [
      'Stride forward cleanly into balanced hip-width split stance.',
      'Lower rear knee under control to just above the floor.',
      'Press through front heel to bring rear leg smoothly into the next stride.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'lunge_walking',
    equipmentProp: 'dumbbells',
    mistakes: ['Short steps that stress the knee', 'Torso collapsing forward'],
    safety: 'Work in a clear space and keep steps controlled.',
    beginnerModification: 'Use Reverse Lunges in place.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Jump Squats',
    isOriginalLibraryItem: true,
    duplicateNote: 'Shares plyometric squat mechanics with "Squat Jumps" (both records preserved).',
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Cardio', 'Full body'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Quadriceps', 'Glutes', 'Calves'],
    secondaryMuscles: ['Core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 12 reps',
    startingPosture: 'Shoulder-width stance with core braced and arms swung behind hips.',
    movementSequence: [
      'Descend smoothly into a half/parallel squat loading legs.',
      'Explode vertically through triple extension of hips, knees, and ankles.',
      'Absorb landing quietly through balls of feet back into controlled squat.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'squat_jump',
    equipmentProp: 'none',
    mistakes: ['Landing with stiff knees', 'Skipping the squat before jumping'],
    safety: 'Skip if you have knee or ankle problems; land softly.',
    beginnerModification: 'Use Bodyweight Squats without the jump.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Squat Jumps',
    isOriginalLibraryItem: true,
    duplicateNote: 'Variant naming of "Jump Squats" (both records preserved independently).',
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Cardio', 'Full body'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Quadriceps', 'Glutes', 'Calves'],
    secondaryMuscles: ['Core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 12 reps',
    startingPosture: 'Athletic squat stance with weight balanced evenly across midfoot.',
    movementSequence: [
      'Sink hips back with neutral chest and arms ready to swing up.',
      'Extend ankles, knees, and hips explosively off the floor.',
      'Cushion impact silently with bent knees and hips pushed back.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'squat_jump',
    equipmentProp: 'none',
    mistakes: ['Landing with stiff knees', 'Heels hitting hard'],
    safety: 'Land softly on the balls of your feet with knees bent.',
    beginnerModification: 'Use Bodyweight Squats without the jump.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Romanian Deadlift',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Back'],
    equipmentTags: ['Barbell', 'Dumbbell'],
    primaryMuscles: ['Hamstrings', 'Glutes'],
    secondaryMuscles: ['Lower Back Erectors', 'Forearms'],
    requiredEquipment: 'Barbell or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    startingPosture: 'Stand tall holding barbell/dumbbells in front of thighs with soft knee bend.',
    movementSequence: [
      'Push hips straight back horizontally while bar glides along thighs/shins.',
      'Stop descent just below kneecap or when hamstring tension peaks with flat spine.',
      'Drive hips forward squeezing glutes smoothly back to upright.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'rdl_hinge',
    equipmentProp: 'barbell',
    mistakes: ['Bending the knees into a squat', 'Rounding the back'],
    safety: 'Keep a flat back; stop if you feel lower-back pain.',
    beginnerModification: 'Use light dumbbells or a hip hinge with no weight.',
    equipmentFreeAlternative: 'Glute Bridge',
  },
  {
    name: 'Kettlebell Swing',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Glutes', 'Legs', 'Cardio', 'Full body'],
    equipmentTags: ['Kettlebell'],
    primaryMuscles: ['Glutes', 'Hamstrings'],
    secondaryMuscles: ['Core', 'Lats', 'Shoulders'],
    requiredEquipment: 'Kettlebell',
    difficulty: 'Intermediate',
    prescription: '3 sets × 15 reps',
    startingPosture: 'Stand behind bell in athletic hinge stance with lats packed and wrists tethered to hips.',
    movementSequence: [
      'Hike kettlebell cleanly high between inner thighs.',
      'Snap hips powerfully upright letting arms float bell to chest height.',
      'Wait for forearms to touch hips before hinging back under control.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'kb_swing',
    equipmentProp: 'kettlebell',
    mistakes: ['Squatting instead of hinging', 'Using arms to lift the bell'],
    safety: 'Keep the back flat and let hips drive the swing.',
    beginnerModification: 'Start with a light weight and a shorter swing.',
    equipmentFreeAlternative: 'Glute Bridge',
  },
  {
    name: 'Dumbbell Thrusters',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Full body', 'Legs', 'Shoulders', 'Triceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes', 'Anterior Deltoids'],
    secondaryMuscles: ['Triceps', 'Core'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Intermediate',
    prescription: '4 sets × 10 reps',
    startingPosture: 'Hold dumbbells cleanly in front rack resting on front delts.',
    movementSequence: [
      'Squat deep keeping elbows lifted above torso.',
      'Drive aggressively out of the bottom using hip momentum.',
      'Carry drive smoothly into full overhead press lockout.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'thruster',
    equipmentProp: 'dumbbells',
    mistakes: ['Pressing before the squat is finished', 'Arching the lower back'],
    safety: 'Use a weight you can control overhead.',
    beginnerModification: 'Do Goblet Squat and Overhead Press separately.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Glute Bridge',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Glutes', 'Legs'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Glutes'],
    secondaryMuscles: ['Hamstrings', 'Core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 15 reps',
    startingPosture: 'Lie supine with knees bent ~90°, feet hip-width flat on mat.',
    movementSequence: [
      'Exhale and tuck pelvis slightly before pressing through heels.',
      'Lift hips until torso forms a straight ramp from knees to shoulders.',
      'Hold 1 second squeeze then lower hips cleanly without slamming.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'glute_bridge',
    equipmentProp: 'mat',
    mistakes: ['Pushing through the toes', 'Overarching the lower back'],
    safety: 'Stop if you feel cramp or pain in the lower back.',
    beginnerModification: 'Hold the top for a shorter time.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Calf Raises',
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Gastrocnemius', 'Soleus'],
    secondaryMuscles: ['Ankle Stabilizers'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    startingPosture: 'Stand tall with feet hip-width apart resting over midfoot.',
    movementSequence: [
      'Press vertically upward through big toe and ball of foot.',
      'Pause cleanly at maximal plantarflexion height for 1 second.',
      'Lower heels slowly for 2 seconds without bouncing.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'calf_raise',
    equipmentProp: 'none',
    mistakes: ['Bouncing at the bottom', 'Rolling onto the outer feet'],
    safety: 'Hold a wall for balance.',
    beginnerModification: 'Do seated or slower two-foot raises.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Push-Ups',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Chest', 'Triceps', 'Shoulders', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Pectoralis Major', 'Triceps'],
    secondaryMuscles: ['Anterior Deltoids', 'Core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–15 reps',
    startingPosture: 'High plank with hands slightly outside shoulder width and glutes/abs tight.',
    movementSequence: [
      'Lower chest cleanly toward the floor with elbows tucked at ~45°.',
      'Pause briefly just above the mat maintaining straight ear-shoulder-ankle alignment.',
      'Press palms forcefully through the floor back to full lockout.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'pushup_standard',
    equipmentProp: 'mat',
    mistakes: ['Sagging hips', 'Flaring elbows out to 90 degrees'],
    safety: 'Stop if you feel sharp shoulder or wrist pain.',
    beginnerModification: 'Perform on knees or against a wall.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Decline Push-Ups',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Chest', 'Shoulders', 'Triceps'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Upper Chest', 'Anterior Deltoids'],
    secondaryMuscles: ['Triceps', 'Core'],
    requiredEquipment: 'Bodyweight & Raised Bench',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    startingPosture: 'Toes elevated on stable bench with hands stacked slightly forward of shoulders.',
    movementSequence: [
      'Keep ribs down and lower upper chest toward floor at 45° elbow angle.',
      'Maintain a rigid plank spine throughout descent.',
      'Press smoothly back up without letting neck droop.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'pushup_decline',
    equipmentProp: 'bench',
    mistakes: ['Head dropping forward', 'Hips sagging'],
    safety: 'Keep the feet on a stable surface at a height you control.',
    beginnerModification: 'Use standard Push-Ups.',
    equipmentFreeAlternative: 'Push-Ups',
  },
  {
    name: 'Pike Push-Ups',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Shoulders', 'Triceps', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Anterior Deltoids', 'Triceps'],
    secondaryMuscles: ['Upper Traps', 'Serratus'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    startingPosture: 'Inverted V pike stance with hips stacked high over hands.',
    movementSequence: [
      'Shift crown of head diagonally forward in front of fingertips as elbows bend.',
      'Touch lightly near floor ahead of hands forming a tripod.',
      'Press diagonally back and up pushing head back through arms.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'pushup_pike',
    equipmentProp: 'mat',
    mistakes: ['Hips too low, turning it into a squat', 'Head hitting the floor fast'],
    safety: 'Keep neck neutral and control each rep.',
    beginnerModification: 'Perform with hands on a raised surface.',
    equipmentFreeAlternative: 'Push-Ups',
  },
  {
    name: 'Bench Press',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Chest', 'Triceps', 'Shoulders'],
    equipmentTags: ['Barbell'],
    primaryMuscles: ['Pectoralis Major', 'Triceps'],
    secondaryMuscles: ['Anterior Deltoids'],
    requiredEquipment: 'Barbell & Bench',
    difficulty: 'Intermediate',
    prescription: '4 sets × 6–8 reps',
    startingPosture: 'Lie supine on bench, feet planted, shoulder blades retracted into pad.',
    movementSequence: [
      'Unrack bar vertically over upper chest with stacked wrists.',
      'Lower bar under control in a slight diagonal arc to lower sternum.',
      'Press smoothly upward and slightly back toward shoulder line.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'bench_press',
    equipmentProp: 'bench',
    mistakes: ['Bouncing the bar off the chest', 'Lifting hips off the bench'],
    safety: 'Use safety pins and have a spotter for heavy sets.',
    beginnerModification: 'Use dumbbells or Push-Ups.',
    equipmentFreeAlternative: 'Push-Ups',
  },
  {
    name: 'Overhead Press',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Shoulders', 'Triceps', 'Core'],
    equipmentTags: ['Barbell', 'Dumbbell'],
    primaryMuscles: ['Anterior & Medial Deltoids', 'Triceps'],
    secondaryMuscles: ['Upper Chest', 'Core'],
    requiredEquipment: 'Barbell or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    startingPosture: 'Stand tall holding bar across front shoulders, glutes squeezed, elbows slightly ahead.',
    movementSequence: [
      'Draw chin back slightly and press bar straight vertically past face.',
      'Push head slightly forward once bar clears brow into stacked overhead lockout.',
      'Lower along same vertical groove under control.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'overhead_press',
    equipmentProp: 'barbell',
    mistakes: ['Excess back arch', 'Pressing the bar forward instead of up'],
    safety: 'Brace your core and keep the bar path close to your face.',
    beginnerModification: 'Use light dumbbells seated.',
    equipmentFreeAlternative: 'Pike Push-Ups',
  },
  {
    name: 'Seated Dumbbell Press',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Shoulders', 'Triceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Deltoids', 'Triceps'],
    secondaryMuscles: ['Upper Chest', 'Trapezius'],
    requiredEquipment: 'Dumbbells & Bench',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    startingPosture: 'Seated upright on bench with dumbbells poised beside ears and elbows slightly tucked.',
    movementSequence: [
      'Press dumbbells upward cleanly converging smoothly overhead without clanking.',
      'Keep ribs braced down over hips throughout press.',
      'Lower elbows slowly back to ear-height depth.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'seated_db_press',
    equipmentProp: 'dumbbells',
    mistakes: ['Arching the back', 'Uneven pressing'],
    safety: 'Lower the weights to shoulder height only if it feels comfortable.',
    beginnerModification: 'Use very light dumbbells.',
    equipmentFreeAlternative: 'Pike Push-Ups',
  },
  {
    name: 'Tricep Dips',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Triceps', 'Chest', 'Shoulders'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Triceps Brachii'],
    secondaryMuscles: ['Anterior Deltoids', 'Lower Chest'],
    requiredEquipment: 'Bench or Dip Bars',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    startingPosture: 'Hands gripping bench edge behind hips, chest open and shoulders depressed away from ears.',
    movementSequence: [
      'Slide hips barely off edge and bend elbows straight backward.',
      'Descend until upper arms reach parallel with floor.',
      'Press upward through heels of palms locking elbows cleanly.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'tricep_dips',
    equipmentProp: 'bench',
    mistakes: ['Shoulders rolling forward', 'Going too deep'],
    safety: 'Stop if you feel shoulder pain; keep the range shallow.',
    beginnerModification: 'Bend knees and keep feet close.',
    equipmentFreeAlternative: 'Push-Ups',
  },
  {
    name: 'Dumbbell Bicep Curls',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Biceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Biceps Brachii', 'Brachialis'],
    secondaryMuscles: ['Forearms'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    startingPosture: 'Stand upright holding dumbbells at sides with palms facing forward and elbows pinned cleanly.',
    movementSequence: [
      'Flex elbows rotating palms cleanly toward shoulders without swinging torso.',
      'Pause briefly at full bicep contraction height.',
      'Lower slowly for a 2-second eccentric back to straight arm.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'bicep_curl',
    equipmentProp: 'dumbbells',
    mistakes: ['Swinging the torso', 'Using too heavy a weight'],
    safety: 'Keep elbows near your sides.',
    beginnerModification: 'Use light dumbbells.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Dumbbell Rows',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Latissimus Dorsi', 'Rhomboids'],
    secondaryMuscles: ['Biceps', 'Rear Deltoids'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 12 each side',
    startingPosture: 'Hinged at ~45° torso angle with flat spine and dumbbells hanging below shoulders.',
    movementSequence: [
      'Pull elbows back smoothly toward hip pockets leading with shoulder blades.',
      'Pause at rib height feeling upper-back squeeze.',
      'Extend arms back smoothly without letting shoulders round forward.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'db_row',
    equipmentProp: 'dumbbells',
    mistakes: ['Rounding the back', 'Pulling with the arm instead of the back'],
    safety: 'Keep a flat back and avoid heavy loads at first.',
    beginnerModification: 'Brace a hand on a bench.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Bent-Over Barbell Row',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Barbell'],
    primaryMuscles: ['Latissimus Dorsi', 'Mid-Back Rhomboids'],
    secondaryMuscles: ['Rear Delts', 'Biceps', 'Spinal Erectors'],
    requiredEquipment: 'Barbell',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    startingPosture: 'Hinge to ~45° holding barbell over midfoot with flat lower back.',
    movementSequence: [
      'Initiate by drawing shoulder blades back and rowing bar to lower chest/navel.',
      'Hold torso angle steady without bobbing upward.',
      'Lower bar to full arm extension maintaining neutral spine.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'barbell_row',
    equipmentProp: 'barbell',
    mistakes: ['Standing too upright', 'Rounding the lower back'],
    safety: 'Keep the back flat and the weight moderate.',
    beginnerModification: 'Use Dumbbell Rows.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Renegade Rows',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Core', 'Biceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Lats', 'Rhomboids', 'Anti-Rotation Core'],
    secondaryMuscles: ['Shoulders', 'Biceps'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Advanced',
    prescription: '3 sets × 8 each arm',
    startingPosture: 'Wide-foot high plank gripping hex dumbbells directly underneath shoulders.',
    movementSequence: [
      'Lock hips square toward floor and drive left hand firmly into ground.',
      'Row right dumbbell smoothly toward hip without twisting pelvis.',
      'Replace right dumbbell gently and alternate sides cleanly.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'renegade_row',
    equipmentProp: 'dumbbells',
    mistakes: ['Hips rotating during the row', 'Losing plank position'],
    safety: 'Use light weights and a stable grip.',
    beginnerModification: 'Do rows from knees on the floor.',
    equipmentFreeAlternative: 'Plank Hold',
  },
  {
    name: 'Lat Pulldown',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Machine'],
    primaryMuscles: ['Latissimus Dorsi'],
    secondaryMuscles: ['Biceps', 'Lower Traps', 'Rhomboids'],
    requiredEquipment: 'Lat Pulldown Machine',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    startingPosture: 'Seated with knees anchored under pads, wide overhand grip reaching overhead.',
    movementSequence: [
      'Depress shoulders downward first before bending elbows.',
      'Pull bar smoothly toward upper chest keeping chest proud.',
      'Control bar overhead into full lat stretch without shrugging neck.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'lat_pulldown',
    equipmentProp: 'machine',
    mistakes: ['Leaning back excessively', 'Pulling the bar behind the neck'],
    safety: 'Pull to the upper chest and control the return.',
    beginnerModification: 'Use a lighter weight.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Pull-Up or Inverted Rows',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Pull-Up Bar', 'Bodyweight'],
    primaryMuscles: ['Latissimus Dorsi', 'Biceps'],
    secondaryMuscles: ['Mid-Traps', 'Forearms', 'Core'],
    requiredEquipment: 'Pull-Up Bar',
    difficulty: 'Intermediate',
    prescription: '4 sets × 8–10 reps',
    startingPosture: 'Dead hang outside shoulder width with ribs braced and ankles crossed cleanly.',
    movementSequence: [
      'Pull shoulder blades down and drive elbows smoothly down to ribs.',
      'Clear chin over bar cleanly without craning neck upward.',
      'Lower smoothly to straight-arm hang over 2 seconds.',
    ],
    recommendedViews: ['Front View', 'Side View'],
    animationPattern: 'pullup',
    equipmentProp: 'pullup_bar',
    mistakes: ['Kipping or swinging', 'Partial range without control'],
    safety: 'Use a sturdy bar and lower slowly.',
    beginnerModification: 'Use a table or low bar for Inverted Rows.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Hanging Leg Raises',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Abs', 'Core'],
    equipmentTags: ['Pull-Up Bar'],
    primaryMuscles: ['Rectus Abdominis', 'Lower Abs'],
    secondaryMuscles: ['Hip Flexors', 'Grip Forearms'],
    requiredEquipment: 'Pull-Up Bar',
    difficulty: 'Advanced',
    prescription: '3 sets × 12 reps',
    startingPosture: 'Hang smoothly from pull-up bar with straight legs and shoulders engaged.',
    movementSequence: [
      'Posteriorly tilt pelvis upward before lifting straight or slightly bent legs.',
      'Raise feet cleanly to hip or chest level without swinging back.',
      'Lower slowly resisting gravity to keep body completely still.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'hanging_leg_raise',
    equipmentProp: 'pullup_bar',
    mistakes: ['Swinging the legs', 'Using momentum'],
    safety: 'Use a secure grip and avoid if you have neck or back issues.',
    beginnerModification: 'Do Dead Bug instead.',
    equipmentFreeAlternative: 'Dead Bug',
  },
  {
    name: 'Plank Hold',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Core', 'Abs'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Transverse Abdominis', 'Rectus Abdominis'],
    secondaryMuscles: ['Shoulders', 'Glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 45 sec',
    startingPosture: 'Forearms resting shoulder-width on mat, toes tucked, neutral gaze at hands.',
    movementSequence: [
      'Lift knees keeping a flat plank beam from crown of head to heels.',
      'Press forearms actively into floor and squeeze glutes gently.',
      'Breathe steadily through ribs without holding breath.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'plank_hold',
    equipmentProp: 'mat',
    mistakes: ['Lower back sagging', 'Hips too high'],
    safety: 'Stop if you feel low-back pain.',
    beginnerModification: 'Drop to knees.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Plank to Push-Up',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Core', 'Abs', 'Triceps', 'Shoulders'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Core', 'Triceps', 'Shoulders'],
    secondaryMuscles: ['Chest', 'Obliques'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    startingPosture: 'Forearm plank with feet slightly wider than hip width for anti-rotation.',
    movementSequence: [
      'Plant right palm directly beneath shoulder, then press left palm to high plank.',
      'Keep hips square like a tabletop without wobbling.',
      'Lower back onto right forearm then left forearm smoothly.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'plank_to_pushup',
    equipmentProp: 'mat',
    mistakes: ['Hips rocking side to side', 'Lowering with uneven arms'],
    safety: 'Keep the hips level and move slowly.',
    beginnerModification: 'Do Plank Hold on the forearms.',
    equipmentFreeAlternative: 'Plank Hold',
  },
  {
    name: 'Dead Bug',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Core', 'Abs'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Transverse Abdominis', 'Deep Core'],
    secondaryMuscles: ['Obliques'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 10 each side',
    startingPosture: 'Lie supine with arms vertical over shoulders and knees bent at 90° tabletop.',
    movementSequence: [
      'Press lower back gently flat against floor mat.',
      'Extend opposite arm overhead and opposite heel just above mat.',
      'Exhale cleanly returning to tabletop before switching sides.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'dead_bug',
    equipmentProp: 'mat',
    mistakes: ['Lower back arching off the floor', 'Moving too fast'],
    safety: 'Keep the lower back gently pressed to the floor.',
    beginnerModification: 'Move only one arm or leg at a time.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Bicycle Crunches',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Abs', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Obliques', 'Rectus Abdominis'],
    secondaryMuscles: ['Hip Flexors'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 reps',
    startingPosture: 'Lie supine with fingertips lightly beside ears and legs lifted in tabletop.',
    movementSequence: [
      'Lift shoulder blades smoothly while rotating ribcage toward opposite knee.',
      'Extend free leg straight forward just above the mat.',
      'Alternate smoothly avoiding neck yanking.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'bicycle_crunch',
    equipmentProp: 'mat',
    mistakes: ['Pulling the neck', 'Rushing the reps'],
    safety: 'Keep the neck relaxed and move with control.',
    beginnerModification: 'Do slower reps without lifting the shoulders far.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Russian Twists',
    isOriginalLibraryItem: true,
    category: 'core',
    muscleTags: ['Abs', 'Core'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Internal & External Obliques'],
    secondaryMuscles: ['Rectus Abdominis'],
    requiredEquipment: 'Bodyweight or Light Weight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 twists',
    startingPosture: 'Seated in balanced V-sit leaning back ~35° with chest proud and hands clasped.',
    movementSequence: [
      'Rotate entire ribcage cleanly to the right tapping near hip.',
      'Sweep torso smoothly across center to left side without rounding lumbar spine.',
      'Keep heels hovered or grounded smoothly.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'russian_twist',
    equipmentProp: 'mat',
    mistakes: ['Rounding the back heavily', 'Only moving the arms'],
    safety: 'Keep the movement controlled and stop if the back hurts.',
    beginnerModification: 'Keep feet on the floor.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Mountain Climbers',
    isOriginalLibraryItem: true,
    category: 'cardio',
    muscleTags: ['Cardio', 'Core', 'Abs', 'Full body'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Cardiorespiratory System', 'Core'],
    secondaryMuscles: ['Shoulders', 'Hip Flexors'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    startingPosture: 'Strong high plank with hands rooted directly below shoulders.',
    movementSequence: [
      'Drive right knee swiftly straight toward chest maintaining level hips.',
      'Switch legs crisply mid-stride driving left knee forward.',
      'Keep shoulders stacked quietly above wrists throughout.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'mountain_climber',
    equipmentProp: 'mat',
    mistakes: ['Hips too high', 'Bouncing the shoulders'],
    safety: 'Keep hands under shoulders and move at a pace you control.',
    beginnerModification: 'Slow the pace or step the feet.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'High Knees',
    isOriginalLibraryItem: true,
    category: 'cardio',
    muscleTags: ['Cardio', 'Core', 'Legs'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Cardio Conditioning', 'Hip Flexors'],
    secondaryMuscles: ['Calves', 'Abs'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    startingPosture: 'Upright athletic stance with elbows bent 90° at sides.',
    movementSequence: [
      'Drive alternating knees briskly to waist level in rhythmic sprint cadence.',
      'Pump opposite arms cleanly upward with upright chest.',
      'Rebound softly off balls of feet.',
    ],
    recommendedViews: ['Side View', 'Front View'],
    animationPattern: 'high_knees',
    equipmentProp: 'none',
    mistakes: ['Leaning back', 'Landing flat-footed hard'],
    safety: 'Land softly on the balls of your feet.',
    beginnerModification: 'March in place.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Jumping Jacks',
    isOriginalLibraryItem: true,
    category: 'cardio',
    muscleTags: ['Cardio', 'Full body', 'Shoulders'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Cardio Conditioning', 'Shoulders'],
    secondaryMuscles: ['Calves', 'Adductors/Abductors'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    startingPosture: 'Feet together with hands resting lightly by outer thighs.',
    movementSequence: [
      'Hop feet cleanly wider than shoulder width while sweeping arms overhead.',
      'Touch overhead smoothly with soft knees.',
      'Hop feet back together returning hands rhythmically to sides.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'jumping_jacks',
    equipmentProp: 'none',
    mistakes: ['Landing with straight knees', 'Arms not fully overhead'],
    safety: 'Land softly and skip if you have knee or ankle issues.',
    beginnerModification: 'Step jacks without jumping.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Burpees',
    isOriginalLibraryItem: true,
    category: 'cardio',
    muscleTags: ['Full body', 'Cardio', 'Chest'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Full Body Conditioning', 'Quadriceps', 'Chest'],
    secondaryMuscles: ['Core', 'Shoulders'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 10 reps',
    startingPosture: 'Athletic standing stance ready to squat smoothly to floor.',
    movementSequence: [
      'Squat and place hands on mat, stepping or jumping feet cleanly back to plank.',
      'Perform crisp chest-to-floor lower or plank hold without hip sag.',
      'Snap feet forward outside hands and stand/jump cleanly overhead.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'burpee',
    equipmentProp: 'mat',
    mistakes: ['Back arching at the bottom', 'Rushing without control'],
    safety: 'Pace yourself and stop if you feel dizzy or short of breath.',
    beginnerModification: 'Step back instead of jumping.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Cat-Cow Stretch',
    isOriginalLibraryItem: true,
    category: 'mobility',
    muscleTags: ['Mobility', 'Stretching', 'Back', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Thoracic & Lumbar Spine', 'Abdominals'],
    secondaryMuscles: ['Neck', 'Shoulders'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 10 breaths',
    startingPosture: 'Quadruped tabletop with wrists stacked under shoulders and knees below hips.',
    movementSequence: [
      'Inhale gently letting belly drop, chest open forward, and tailbone lift (Cow).',
      'Exhale pressing mat away, tucking pelvis, and rounding mid-back smoothly skyward (Cat).',
      'Move rhythmically vertebra by vertebra matched to breath.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'cat_cow',
    equipmentProp: 'mat',
    mistakes: ['Moving too fast', 'Forcing the range'],
    safety: 'Move gently within a comfortable range.',
    beginnerModification: null,
    equipmentFreeAlternative: null,
  },
  {
    name: 'Childs Pose',
    isOriginalLibraryItem: true,
    category: 'mobility',
    muscleTags: ['Stretching', 'Mobility', 'Back', 'Shoulders'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Latissimus Dorsi', 'Lower Back'],
    secondaryMuscles: ['Hips', 'Shoulders'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 45 sec',
    startingPosture: 'Kneeling comfortably on mat with big toes close together.',
    movementSequence: [
      'Sink hips gently back toward heels while walking fingertips long overhead.',
      'Rest forehead softly toward mat allowing ribs to expand laterally.',
      'Breathe deeply releasing upper-back and hip tension.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'childs_pose',
    equipmentProp: 'mat',
    mistakes: ['Forcing the hips down', 'Holding the breath'],
    safety: 'Use a pillow under the chest if the hips feel tight.',
    beginnerModification: null,
    equipmentFreeAlternative: null,
  },
  {
    name: 'Hip Flexor Stretch',
    isOriginalLibraryItem: true,
    category: 'mobility',
    muscleTags: ['Stretching', 'Mobility', 'Legs', 'Glutes'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Psoas', 'Iliacus', 'Rectus Femoris'],
    secondaryMuscles: ['Glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 30 sec each',
    startingPosture: 'Half-kneeling 90/90 split stance with back knee padded on mat.',
    movementSequence: [
      'Squeeze rear glute gently tucking tailbone underneath.',
      'Glide hips forward slightly keeping torso completely upright.',
      'Optional overhead reach to lengthen front hip line cleanly.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'hip_flexor_stretch',
    equipmentProp: 'mat',
    mistakes: ['Arching the lower back', 'Leaning forward'],
    safety: 'Stay in a gentle stretch, never sharp pain.',
    beginnerModification: 'Use a shorter lunge stance.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Seated Forward Fold',
    isOriginalLibraryItem: true,
    category: 'mobility',
    muscleTags: ['Stretching', 'Mobility', 'Legs', 'Back'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Hamstrings', 'Spinal Erectors'],
    secondaryMuscles: ['Calves'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 40 sec',
    startingPosture: 'Seated tall on sit-bones with legs extended forward and toes upright.',
    movementSequence: [
      'Inhale lengthening crown upward before hinging softly forward from hips.',
      'Reach hands smoothly along shins or ankles preserving long spine.',
      'Breathe smoothly into tight hamstring fascia without bouncing.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'seated_forward_fold',
    equipmentProp: 'mat',
    mistakes: ['Rounding the spine aggressively', 'Bouncing into the stretch'],
    safety: 'Bend the knees if the hamstrings are tight.',
    beginnerModification: 'Sit on a folded towel.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Worlds Greatest Stretch',
    isOriginalLibraryItem: true,
    category: 'mobility',
    muscleTags: ['Mobility', 'Stretching', 'Full body', 'Legs'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Hip Flexors', 'Thoracic Spine', 'Hamstrings'],
    secondaryMuscles: ['Shoulders', 'Glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 6 each side',
    startingPosture: 'Deep forward runner’s lunge with rear leg straight and opposite hand planted.',
    movementSequence: [
      'Lower inside elbow smoothly toward inner ankle feeling deep hip opener.',
      'Sweep same arm upward rotating chest cleanly toward front knee.',
      'Follow gaze smoothly toward elevated hand before switching sides.',
    ],
    recommendedViews: ['3/4 Studio View', 'Side View'],
    animationPattern: 'worlds_greatest_stretch',
    equipmentProp: 'mat',
    mistakes: ['Rushing the rotation', 'Losing balance'],
    safety: 'Move slowly and hold a wall if needed.',
    beginnerModification: 'Skip the rotation and hold the lunge.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Superman Holds',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Glutes', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Spinal Erectors', 'Glutes'],
    secondaryMuscles: ['Upper Back', 'Rear Deltoids'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 sec',
    startingPosture: 'Lie prone face-down with arms extended forward in Y-line and neck neutral.',
    movementSequence: [
      'Engage glutes and upper back lifting arms and legs smoothly a few inches off mat.',
      'Keep chin tucked gently downward toward floor to avoid neck strain.',
      'Pause calmly breathing evenly, then lower softly.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'superman_hold',
    equipmentProp: 'mat',
    mistakes: ['Neck craning up', 'Holding the breath'],
    safety: 'Lift gently and keep the neck long.',
    beginnerModification: 'Lift only the arms or only the legs.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Resistance Band Pull-Apart',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Back', 'Shoulders'],
    equipmentTags: ['Resistance band'],
    primaryMuscles: ['Rear Deltoids', 'Rhomboids', 'Mid-Traps'],
    secondaryMuscles: ['Triceps'],
    requiredEquipment: 'Resistance Band',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    startingPosture: 'Stand tall holding resistance band shoulder-width at chest level with straight arms.',
    movementSequence: [
      'Pull shoulder blades gently back and sweep hands outward stretching band horizontally.',
      'Touch band lightly across upper sternum squeezing upper back cleanly.',
      'Return smoothly under control resisting snapback.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'band_pull_apart',
    equipmentProp: 'band',
    mistakes: ['Shrugging shoulders toward ears', 'Flaring lower ribs'],
    safety: 'Use light tension and keep wrists neutral.',
    beginnerModification: 'Hold wider on the band for lighter resistance.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Leg Press Machine',
    isOriginalLibraryItem: false,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Machine'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    requiredEquipment: 'Leg Press Machine',
    difficulty: 'Beginner',
    prescription: '4 sets × 10–12 reps',
    startingPosture: 'Lower back and hips pressed flush into padded seat, feet shoulder-width on sled.',
    movementSequence: [
      'Unlock safety catches and lower sled smoothly keeping tailbone pinned to seat.',
      'Stop at deep 90–100° knee flexion without lower back peeling up.',
      'Drive through full midfoot just short of hard knee snap lockout.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'leg_press',
    equipmentProp: 'machine',
    mistakes: ['Lower back lifting off pad', 'Locking knees violently at top'],
    safety: 'Keep safety stops engaged cleanly and control eccentric speed.',
    beginnerModification: 'Use a shallower depth range with lighter sled load.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
];

export const EXERCISE_DATABASE: ExerciseSpec[] = RAW_EXERCISES.map(raw => ({
  ...raw,
  id: slugify(raw.name),
  existingVideo: EXISTING_EXERCISE_VIDEOS[raw.name] ?? NO_VIDEO,
}));

export const EXERCISE_BY_NAME: Record<string, ExerciseSpec> = Object.fromEntries(
  EXERCISE_DATABASE.map(item => [item.name, item]),
);

export const ALL_LIBRARY_CATEGORIES = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Glutes',
  'Abs',
  'Core',
  'Cardio',
  'Full body',
  'Stretching',
  'Mobility',
  'Bodyweight',
  'Dumbbell',
  'Barbell',
  'Machine',
  'Resistance band',
] as const;

export function isSafeVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/videos/') && !trimmed.includes('..')) {
    return /^\/videos\/[a-zA-Z0-9._/-]+\.(mp4|webm|mov)$/i.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function buildGenerationBrief(spec: ExerciseSpec, athleteGender: 'male' | 'female' | 'both' = 'both'): string {
  return [
    `Exercise: ${spec.name} (${spec.difficulty} · ${spec.primaryMuscles.join(', ')})`,
    `Athlete Model: Realistic adult ${athleteGender === 'both' ? 'male and female' : athleteGender} fitness athlete in fitted obsidian athletic wear, natural proportions, consistent appearance across all frames.`,
    `Environment: Modern dark-luxury architectural gym studio with soft key lighting, overhead rim highlight, matte rubber floor, exact equipment (${spec.requiredEquipment}).`,
    `Camera & Framing: Full-body clear framing (${spec.recommendedViews.join(' + ')}), 60fps smooth 4-second seamless loop, zero equipment morphing.`,
    `Biomechanical Start: ${spec.startingPosture}`,
    `Execution Sequence: ${spec.movementSequence.join(' -> ')}`,
    `Safety & Mistakes Avoided: Avoid ${spec.mistakes.join('; ')}.`,
  ].join('\n');
}

export interface EffectiveVideoResolution {
  spec: ExerciseSpec;
  hasPlayableVideo: boolean;
  activeVideoUrl: string | null;
  thumbnailUrl: string | null;
  sourceLabel: string;
  badgeTone: 'existing' | 'custom' | 'animated3d' | 'flagged';
  status: VideoAdminStatus;
  attribution: string | null;
  biomechanicalFlags: string[];
  briefValidated: boolean;
  linkCheckStatus: 'unchecked' | 'ok' | 'rate_limited' | 'error';
}

export function resolveExerciseVideo(
  spec: ExerciseSpec,
  adminRecord?: ExerciseVideoAdminRecord,
): EffectiveVideoResolution {
  const customUrl = isSafeVideoUrl(adminRecord?.customVideoUrl)
    ? adminRecord!.customVideoUrl!.trim()
    : null;
  const existingUrl = isSafeVideoUrl(spec.existingVideo.videoUrl)
    ? spec.existingVideo.videoUrl
    : null;

  const explicitStatus = adminRecord?.status;
  const isBlocked = explicitStatus === 'rejected' || explicitStatus === 'broken';
  const flags = adminRecord?.biomechanicalFlags ?? [];

  if (!isBlocked && customUrl) {
    return {
      spec,
      hasPlayableVideo: true,
      activeVideoUrl: customUrl,
      thumbnailUrl: spec.existingVideo.thumbnailUrl,
      sourceLabel: 'Admin Verified Video',
      badgeTone: 'custom',
      status: explicitStatus ?? 'custom_video',
      attribution: 'Verified studio / custom demonstration video',
      biomechanicalFlags: flags,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: adminRecord?.linkCheckStatus ?? 'unchecked',
    };
  }

  if (!isBlocked && existingUrl) {
    const brokenAtProbe =
      adminRecord?.linkCheckStatus === 'error' || adminRecord?.linkCheckStatus === 'rate_limited';
    return {
      spec,
      hasPlayableVideo: !brokenAtProbe,
      activeVideoUrl: brokenAtProbe ? null : existingUrl,
      thumbnailUrl: spec.existingVideo.thumbnailUrl,
      sourceLabel: brokenAtProbe
        ? '3D Animated Fallback (External Link Unavailable)'
        : 'Existing Video · Wikimedia Commons',
      badgeTone: brokenAtProbe ? 'animated3d' : 'existing',
      status: brokenAtProbe ? 'broken' : explicitStatus ?? 'existing_video',
      attribution: spec.existingVideo.attribution,
      biomechanicalFlags: flags,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: adminRecord?.linkCheckStatus ?? 'unchecked',
    };
  }

  if (explicitStatus === 'awaiting_review' || explicitStatus === 'rejected') {
    return {
      spec,
      hasPlayableVideo: false,
      activeVideoUrl: null,
      thumbnailUrl: null,
      sourceLabel:
        explicitStatus === 'rejected'
          ? 'Flagged for Review · 3D Safe Reference'
          : 'Awaiting Review · 3D Biomechanical Demo',
      badgeTone: 'flagged',
      status: explicitStatus,
      attribution: null,
      biomechanicalFlags: flags,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: adminRecord?.linkCheckStatus ?? 'unchecked',
    };
  }

  return {
    spec,
    hasPlayableVideo: false,
    activeVideoUrl: null,
    thumbnailUrl: null,
    sourceLabel: '3D Animated Demo · Biomechanical Engine',
    badgeTone: 'animated3d',
    status: explicitStatus ?? 'animated_3d',
    attribution: 'Generated procedurally from validated joint biomechanics (external AI video API not connected)',
    biomechanicalFlags: flags,
    briefValidated: Boolean(adminRecord?.briefValidated),
    linkCheckStatus: adminRecord?.linkCheckStatus ?? 'unchecked',
  };
}

export interface LibraryAuditSummary {
  totalExercises: number;
  originalAuditedCount: number;
  existingVideosAvailable: number;
  missingOriginalVideos: number;
  animatedFallbackActive: number;
  awaitingReviewCount: number;
  brokenCount: number;
  customApprovedCount: number;
  duplicatePairs: [string, string][];
}

export function computeLibraryAuditSummary(
  records: Record<string, ExerciseVideoAdminRecord>,
): LibraryAuditSummary {
  let existingVideosAvailable = 0;
  let animatedFallbackActive = 0;
  let awaitingReviewCount = 0;
  let brokenCount = 0;
  let customApprovedCount = 0;
  let missingOriginalVideos = 0;

  for (const ex of EXERCISE_DATABASE) {
    if (ex.isOriginalLibraryItem && !ex.existingVideo.videoUrl) {
      missingOriginalVideos += 1;
    }
    const res = resolveExerciseVideo(ex, records[ex.name]);
    if (res.status === 'existing_video' && res.hasPlayableVideo) existingVideosAvailable += 1;
    else if (res.status === 'custom_video' && res.hasPlayableVideo) customApprovedCount += 1;
    else if (res.status === 'awaiting_review' || res.status === 'rejected') awaitingReviewCount += 1;
    else if (res.status === 'broken') brokenCount += 1;
    else animatedFallbackActive += 1;
  }

  return {
    totalExercises: EXERCISE_DATABASE.length,
    originalAuditedCount: EXERCISE_DATABASE.filter(e => e.isOriginalLibraryItem).length,
    existingVideosAvailable,
    missingOriginalVideos,
    animatedFallbackActive,
    awaitingReviewCount,
    brokenCount,
    customApprovedCount,
    duplicatePairs: [['Jump Squats', 'Squat Jumps']],
  };
}
