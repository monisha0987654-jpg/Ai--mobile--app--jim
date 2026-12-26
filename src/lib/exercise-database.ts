import type { ExerciseVideo, InstructorVideoClip } from '@/lib/exercise-library';

export type MuscleZoneKey =
  | 'chest'
  | 'upper_back'
  | 'lats'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

export const MUSCLE_ZONE_LABELS: Record<MuscleZoneKey, string> = {
  chest: 'Chest (Pectorals)',
  upper_back: 'Upper Back & Traps',
  lats: 'Latissimus Dorsi',
  shoulders: 'Deltoids',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms & Grip',
  core: 'Abs & Core',
  glutes: 'Glutes',
  quads: 'Quadriceps',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
};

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
  | 'calf_raise_seated'
  | 'step_up'
  | 'pushup_standard'
  | 'pushup_decline'
  | 'pushup_pike'
  | 'bench_press'
  | 'overhead_press'
  | 'seated_db_press'
  | 'lateral_raise'
  | 'tricep_dips'
  | 'bicep_curl'
  | 'hammer_curl'
  | 'wrist_curl'
  | 'farmers_walk'
  | 'db_row'
  | 'barbell_row'
  | 'renegade_row'
  | 'lat_pulldown'
  | 'pullup'
  | 'cable_face_pull'
  | 'cable_pushdown'
  | 'cable_fly'
  | 'cable_row'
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
  | 'band_row'
  | 'band_glute_bridge'
  | 'leg_press';

export type EquipmentPropType =
  | 'none'
  | 'barbell'
  | 'dumbbells'
  | 'kettlebell'
  | 'bench'
  | 'pullup_bar'
  | 'machine'
  | 'cable'
  | 'band'
  | 'mat';

export type CameraAngleView = '3/4 Studio View' | 'Side View' | 'Front View' | 'Rear View';

export type VideoAdminStatus =
  | 'existing_video'
  | 'animated_3d'
  | 'custom_video'
  | 'awaiting_review'
  | 'broken'
  | 'rejected';

export interface ExerciseQcChecklist {
  exerciseNameMatch: boolean;
  equipmentMatch: boolean;
  movementAccuracy: boolean;
  startEndVisible: boolean;
  fullBodyCamera: boolean;
  instructorQuality: boolean;
}

export interface ExerciseVideoAdminRecord {
  status?: VideoAdminStatus;
  customVideoUrl?: string | null;
  customMaleVideoUrl?: string | null;
  customFemaleVideoUrl?: string | null;
  qcChecklist?: ExerciseQcChecklist;
  linkCheckStatus?: 'unchecked' | 'ok' | 'rate_limited' | 'timeout' | 'unsupported_format' | 'error';
  linkHttpStatus?: number | null;
  briefValidated?: boolean;
  validatedPromptBrief?: string | null;
  biomechanicalFlags?: string[];
  updatedAt?: string;
}

export interface ExerciseSpec {
  id: string;
  name: string;
  aliases?: string[];
  isOriginalLibraryItem: boolean;
  duplicateNote?: string;
  category: 'lower_body' | 'upper_body' | 'core' | 'cardio' | 'mobility';
  muscleTags: string[];
  equipmentTags: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  targetMuscleZones: MuscleZoneKey[];
  secondaryMuscleZones: MuscleZoneKey[];
  requiredEquipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  prescription: string;
  restPeriod: string;
  breathingTechnique: string;
  safeRangeOfMotion: string;
  startingPosture: string;
  movementSequence: string[];
  recommendedViews: CameraAngleView[];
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
const CC_BY_SA_4 = 'CC BY-SA 4.0';
const NO_VIDEO: ExerciseVideo = {
  videoUrl: null,
  thumbnailUrl: null,
  videoSource: null,
  attribution: null,
  instructorVideos: [],
  excludedVideoNote: null,
};

export const EXISTING_EXERCISE_VIDEOS: Record<string, ExerciseVideo> = {
  'Goblet Squat': {
    videoUrl: null,
    thumbnailUrl: null,
    videoSource: null,
    attribution: null,
    instructorVideos: [],
    excludedVideoNote:
      'Excluded prior Kettlebell_Racked_Squats_(side_view).webm: shows kettlebell racked at shoulder instead of a single dumbbell/kettlebell cupped vertically at sternum for Goblet Squat.',
  },
  'Barbell Squat': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/b/b6/Barbell_back_squat_exercise_demonstration.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Barbell_back_squat_exercise_demonstration.webm/500px-Barbell_back_squat_exercise_demonstration.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_SA_4} · "Barbell back squat exercise demonstration" by Your Move`,
    instructorVideos: [
      {
        id: 'barbell-squat-male-studio',
        gender: 'male',
        instructorName: 'Male Instructor (Studio)',
        angleLabel: '3/4 Studio',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/b/b6/Barbell_back_squat_exercise_demonstration.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Barbell_back_squat_exercise_demonstration.webm/500px-Barbell_back_squat_exercise_demonstration.webm.jpg',
        cameraAngle: '3/4 Studio View',
        durationSec: 14,
        resolution: '720x1280',
        attribution: `${CC_BY_SA_4} · "Barbell back squat exercise demonstration" by Your Move`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes:
          'Head-to-feet full body visible on neutral studio background; barbell back squat from start to finish.',
      },
      {
        id: 'barbell-squat-male-rack',
        gender: 'male',
        instructorName: 'Male Instructor (Power Rack)',
        angleLabel: '3/4 Rear',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/5/5c/Squat_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Squat_-_exercise_demonstration_video.webm/500px-Squat_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: 'Rear View',
        durationSec: 7.1,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Squat - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes: 'Full-body barbell squat in power rack showing bar path and stance.',
      },
    ],
  },
  'Bench Press': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/7/77/Barbell_bench_press_exercise_demonstration.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Barbell_bench_press_exercise_demonstration.webm/500px-Barbell_bench_press_exercise_demonstration.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_SA_4} · "Barbell bench press exercise demonstration" by Your Move`,
    instructorVideos: [
      {
        id: 'bench-press-male',
        gender: 'male',
        instructorName: 'Male Instructor',
        angleLabel: '3/4 Studio',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/7/77/Barbell_bench_press_exercise_demonstration.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Barbell_bench_press_exercise_demonstration.webm/500px-Barbell_bench_press_exercise_demonstration.webm.jpg',
        cameraAngle: '3/4 Studio View',
        durationSec: 14.8,
        resolution: '720x1280',
        attribution: `${CC_BY_SA_4} · "Barbell bench press exercise demonstration" by Your Move`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes: 'Clean studio flat bench barbell press showing foot plant, bar path, and lockout.',
      },
      {
        id: 'bench-press-female',
        gender: 'female',
        instructorName: 'Female Instructor',
        angleLabel: '3/4 Front',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/d/df/Bench_press_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Bench_press_-_exercise_demonstration_video.webm/500px-Bench_press_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: 'Front View',
        durationSec: 7.1,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Bench press - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes: 'Gym rack flat bench barbell press showing arch, grip width, and rep cadence.',
      },
    ],
  },
  'Bent-Over Barbell Row': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/b/b2/Bent-over_row_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Bent-over_row_-_exercise_demonstration_video.webm/500px-Bent-over_row_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Bent-over row - exercise demonstration video" by FitnessScape`,
    instructorVideos: [
      {
        id: 'barbell-row-female',
        gender: 'female',
        instructorName: 'Female Instructor',
        angleLabel: '3/4 Front',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/b/b2/Bent-over_row_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Bent-over_row_-_exercise_demonstration_video.webm/500px-Bent-over_row_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: '3/4 Studio View',
        durationSec: 5.2,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Bent-over row - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes: 'Full-body head-to-feet view of bent-over barbell row with hip hinge.',
      },
    ],
  },
  'Lat Pulldown': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/6/69/Lat_pulldown_exercise_demonstration.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Lat_pulldown_exercise_demonstration.webm/500px-Lat_pulldown_exercise_demonstration.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_SA_4} · "Lat pulldown exercise demonstration" by Your Move`,
    instructorVideos: [
      {
        id: 'lat-pulldown-female',
        gender: 'female',
        instructorName: 'Female Instructor',
        angleLabel: 'Side View',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/6/69/Lat_pulldown_exercise_demonstration.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Lat_pulldown_exercise_demonstration.webm/500px-Lat_pulldown_exercise_demonstration.webm.jpg',
        cameraAngle: 'Side View',
        durationSec: 18.3,
        resolution: '720x1280',
        attribution: `${CC_BY_SA_4} · "Lat pulldown exercise demonstration" by Your Move`,
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes:
          'Full-body seated cable lat pulldown showing thigh-pad lock, bar path, and scapular control.',
      },
    ],
  },
  'Pull-Up or Inverted Rows': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/1/15/Pull-ups_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Pull-ups_-_exercise_demonstration_video.webm/500px-Pull-ups_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Pull-ups - exercise demonstration video" by FitnessScape`,
    instructorVideos: [
      {
        id: 'pullups-male',
        gender: 'male',
        instructorName: 'Male Instructor',
        angleLabel: 'Rear View',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/1/15/Pull-ups_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Pull-ups_-_exercise_demonstration_video.webm/500px-Pull-ups_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: 'Rear View',
        durationSec: 6,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Pull-ups - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: false,
        qcStatus: 'verified',
        qcNotes:
          'Clear bar grip and scapular/lat mechanics from rear; lower legs cropped below hips.',
      },
    ],
  },
  'Overhead Press': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/6/69/Shoulder_press_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Shoulder_press_-_exercise_demonstration_video.webm/500px-Shoulder_press_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Shoulder press - exercise demonstration video" by FitnessScape`,
    instructorVideos: [
      {
        id: 'overhead-press-male',
        gender: 'male',
        instructorName: 'Male Instructor',
        angleLabel: 'Rear Barbell',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/6/69/Shoulder_press_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Shoulder_press_-_exercise_demonstration_video.webm/500px-Shoulder_press_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: 'Rear View',
        durationSec: 6.9,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Shoulder press - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: false,
        qcStatus: 'verified',
        qcNotes:
          'Standing barbell overhead press showing shoulder lockout path; cropped below mid-thigh.',
      },
    ],
  },
  'Hanging Leg Raises': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/b/bf/Leg_raises_-_exercise_demonstration_video.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Leg_raises_-_exercise_demonstration_video.webm/500px-Leg_raises_-_exercise_demonstration_video.webm.jpg',
    videoSource: COMMONS,
    attribution: `${CC_BY_3} · "Leg raises - exercise demonstration video" by FitnessScape`,
    instructorVideos: [
      {
        id: 'hanging-leg-raises-male',
        gender: 'male',
        instructorName: 'Male Instructor',
        angleLabel: '3/4 Front',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/b/bf/Leg_raises_-_exercise_demonstration_video.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Leg_raises_-_exercise_demonstration_video.webm/500px-Leg_raises_-_exercise_demonstration_video.webm.jpg',
        cameraAngle: 'Front View',
        durationSec: 3.8,
        resolution: '1280x720',
        attribution: `${CC_BY_3} · "Leg raises - exercise demonstration video" by FitnessScape`,
        exactEquipmentMatch: true,
        fullBodyVisible: false,
        qcStatus: 'verified',
        qcNotes:
          'Pull-up bar hanging leg raise execution; ankles slightly cropped at bottom of frame.',
      },
    ],
  },
  'Leg Press Machine': {
    videoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/8/83/Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm',
    thumbnailUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm/500px-Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm.jpg',
    videoSource: COMMONS,
    attribution:
      'Public Domain · "Muscle Strengthening at the Gym - Seated Leg Press" (CDC / NIH)',
    instructorVideos: [
      {
        id: 'leg-press-female',
        gender: 'female',
        instructorName: 'Female Instructor',
        angleLabel: 'Side View',
        videoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/8/83/Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm',
        thumbnailUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm/500px-Muscle_Strengthening_at_the_Gym_-_Seated_Leg_Press.webm.jpg',
        cameraAngle: 'Side View',
        durationSec: 68.9,
        resolution: '320x240',
        attribution:
          'Public Domain · "Muscle Strengthening at the Gym - Seated Leg Press" (CDC / NIH)',
        exactEquipmentMatch: true,
        fullBodyVisible: true,
        qcStatus: 'verified',
        qcNotes:
          'Full-body seated leg press machine instructional clip; 240p legacy resolution flagged for eventual HD upgrade.',
      },
    ],
  },
  'Push-Ups': {
    videoUrl: null,
    thumbnailUrl: null,
    videoSource: null,
    attribution: null,
    instructorVideos: [],
    excludedVideoNote:
      'Excluded prior Interval_Push-ups.webm: filmed outdoors on sand using kettlebell handles and letterbox bars instead of flat-floor bodyweight Push-Ups.',
  },
  Burpees: {
    videoUrl: null,
    thumbnailUrl: null,
    videoSource: null,
    attribution: null,
    instructorVideos: [],
    excludedVideoNote:
      'Excluded prior Burpee_How_To.webm: midpoint camera framing is tightly cropped to knees/thighs rather than showing full-body head-to-feet Burpee movement.',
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
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['core', 'upper_back'],
    requiredEquipment: 'Dumbbell or Kettlebell',
    difficulty: 'Beginner',
    prescription: '4 sets × 10–12 reps',
    restPeriod: '75 sec',
    breathingTechnique: 'Inhale and brace core as you descend; exhale cleanly driving out of the hole.',
    safeRangeOfMotion: 'Thighs parallel or hip crease slightly below knees with heels flat and neutral spine.',
    startingPosture: 'Stand shoulder-width apart cradling weight vertically at sternum height.',
    movementSequence: [
      'Brace core and draw hips back while knees track over mid-foot.',
      'Descend until thighs reach parallel with upright thoracic posture.',
      'Drive through full foot pressure back to tall hip lockout.',
    ],
    recommendedViews: ['Side View', 'Front View', '3/4 Studio View'],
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
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['upper_back', 'core'],
    requiredEquipment: 'Barbell & Squat Rack',
    difficulty: 'Intermediate',
    prescription: '4 sets × 6–8 reps',
    restPeriod: '120–150 sec',
    breathingTechnique: 'Take a 360° diaphragmatic brace before descending; exhale past the sticking point.',
    safeRangeOfMotion: 'Crease of hip just below top of knee while keeping lumbar spine neutral and heels planted.',
    startingPosture: 'Barbell centered across upper traps with feet rooted outside shoulder width.',
    movementSequence: [
      'Take a diaphragmatic breath and brace ribs toward pelvis.',
      'Lower hips cleanly to crease below knee while maintaining neutral bar path over mid-foot.',
      'Drive forcefully upward without shifting onto toes.',
    ],
    recommendedViews: ['Side View', 'Front View', '3/4 Studio View'],
    animationPattern: 'squat_barbell',
    equipmentProp: 'barbell',
    mistakes: ['Rounding the lower back', 'Bouncing out of the bottom'],
    safety: 'Use a squat rack with safety pins set just below the bottom position.',
    beginnerModification: 'Use Goblet Squat with dumbbells first.',
    equipmentFreeAlternative: 'Bodyweight Squats',
  },
  {
    name: 'Bodyweight Squats',
    aliases: ['Squats'],
    isOriginalLibraryItem: true,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Calves', 'Core'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['calves', 'core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale steadily lowering down; exhale smoothly standing to full extension.',
    safeRangeOfMotion: 'Thighs near parallel without lumbar tucking or heels peeling upward.',
    startingPosture: 'Stand tall with toes angled 10–15° outward and arms ready to counterbalance.',
    movementSequence: [
      'Initiate simultaneously at hips and knees while extending arms forward.',
      'Descend with heels planted until thighs approach parallel.',
      'Push floor away and squeeze glutes cleanly at standing.',
    ],
    recommendedViews: ['Side View', 'Front View', '3/4 Studio View'],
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
    muscleTags: ['Legs', 'Glutes', 'Functional'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Gluteus Maximus'],
    secondaryMuscles: ['Gluteus Medius', 'Core'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['hamstrings', 'core'],
    requiredEquipment: 'Dumbbells & Bench',
    difficulty: 'Advanced',
    prescription: '4 sets × 10 each leg',
    restPeriod: '90 sec',
    breathingTechnique: 'Inhale lowering back knee down; exhale driving forcefully through the front heel.',
    safeRangeOfMotion: 'Rear knee stops 2–4 cm above floor with ~90° bend in front knee over midfoot.',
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
    muscleTags: ['Legs', 'Glutes', 'Functional'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Stabilizers'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['hamstrings', 'calves'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 10 each',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale as you step back and lower; exhale driving up through the lead heel.',
    safeRangeOfMotion: '90° front and rear knee flexion without slamming rear kneecap into floor.',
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
    muscleTags: ['Legs', 'Glutes', 'Functional'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['hamstrings', 'calves'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10 each side',
    restPeriod: '75 sec',
    breathingTechnique: 'Inhale smoothly during each lunge drop; exhale driving forward into next step.',
    safeRangeOfMotion: 'Controlled 90/90 split depth with upright torso and stable front ankle.',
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
    targetMuscleZones: ['quads', 'glutes', 'calves'],
    secondaryMuscleZones: ['core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 12 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale loading down into squat; forcefully exhale during upward jump drive.',
    safeRangeOfMotion: 'Half-to-parallel squat depth loading into soft, spring-loaded toe-to-heel landing.',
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
    targetMuscleZones: ['quads', 'glutes', 'calves'],
    secondaryMuscleZones: ['core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 12 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale loading hips back; exhale sharply on takeoff and absorb silently.',
    safeRangeOfMotion: 'Quarter-to-parallel depth with knees softly bent on every landing.',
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
    targetMuscleZones: ['hamstrings', 'glutes'],
    secondaryMuscleZones: ['upper_back', 'forearms'],
    requiredEquipment: 'Barbell or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '90–120 sec',
    breathingTechnique: 'Inhale and lock core at top; hinge down slowly, exhale driving hips forward.',
    safeRangeOfMotion: 'Mid-shin depth (where hamstring flexibility ends without lumbar rounding).',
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
    muscleTags: ['Glutes', 'Legs', 'Cardio', 'Full body', 'Functional'],
    equipmentTags: ['Kettlebell'],
    primaryMuscles: ['Glutes', 'Hamstrings'],
    secondaryMuscles: ['Core', 'Lats', 'Shoulders'],
    targetMuscleZones: ['glutes', 'hamstrings'],
    secondaryMuscleZones: ['core', 'lats', 'forearms'],
    requiredEquipment: 'Kettlebell',
    difficulty: 'Intermediate',
    prescription: '3 sets × 15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale sharp on back-swing hike; forceful crisp exhale ("tss") at top hip snap.',
    safeRangeOfMotion: 'Chest-height float with vertical plank posture at top; never hyperextend lower back.',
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
    muscleTags: ['Full body', 'Legs', 'Shoulders', 'Triceps', 'Functional'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Glutes', 'Anterior Deltoids'],
    secondaryMuscles: ['Triceps', 'Core'],
    targetMuscleZones: ['quads', 'glutes', 'shoulders'],
    secondaryMuscleZones: ['triceps', 'core'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Intermediate',
    prescription: '4 sets × 10 reps',
    restPeriod: '75–90 sec',
    breathingTechnique: 'Inhale on squat descent; continuous forceful exhale driving overhead to lockout.',
    safeRangeOfMotion: 'Parallel squat into stacked vertical overhead alignment with ribs braced down.',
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
    targetMuscleZones: ['glutes'],
    secondaryMuscleZones: ['hamstrings', 'core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 15 reps',
    restPeriod: '45–60 sec',
    breathingTechnique: 'Exhale tucking pelvis slightly as you bridge upward; inhale lowering with control.',
    safeRangeOfMotion: 'Straight diagonal line from shoulders to knees without lumbar hyperextension.',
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
    muscleTags: ['Calves', 'Legs'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Gastrocnemius', 'Soleus'],
    secondaryMuscles: ['Ankle Stabilizers'],
    targetMuscleZones: ['calves'],
    secondaryMuscleZones: ['quads'],
    requiredEquipment: 'Bodyweight or Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale rising cleanly onto balls of feet; inhale lowering slowly over 2 seconds.',
    safeRangeOfMotion: 'Full controlled plantarflexion peak down to neutral/gentle heel stretch without bouncing.',
    startingPosture: 'Stand tall with feet hip-width apart resting over midfoot.',
    movementSequence: [
      'Press vertically upward through big toe and ball of foot.',
      'Pause cleanly at maximal plantarflexion height for 1 second.',
      'Lower heels slowly for 2 seconds without bouncing.',
    ],
    recommendedViews: ['Side View', 'Front View', 'Rear View'],
    animationPattern: 'calf_raise',
    equipmentProp: 'none',
    mistakes: ['Bouncing at the bottom', 'Rolling onto the outer feet'],
    safety: 'Hold a wall for balance.',
    beginnerModification: 'Do seated or slower two-foot raises.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Seated Calf Raises',
    isOriginalLibraryItem: false,
    category: 'lower_body',
    muscleTags: ['Calves', 'Legs'],
    equipmentTags: ['Machine', 'Dumbbell'],
    primaryMuscles: ['Soleus', 'Gastrocnemius'],
    secondaryMuscles: ['Ankle Stabilizers'],
    targetMuscleZones: ['calves'],
    secondaryMuscleZones: [],
    requiredEquipment: 'Seated Calf Machine or Bench + Dumbbells',
    difficulty: 'Beginner',
    prescription: '4 sets × 15–20 reps',
    restPeriod: '45–60 sec',
    breathingTechnique: 'Exhale pushing knees/load up via forefoot; inhale lowering heels into full stretch.',
    safeRangeOfMotion: 'Slow full ankle dorsiflexion stretch at bottom to peak plantarflexion squeeze.',
    startingPosture: 'Seated upright on bench with balls of feet grounded and dumbbells resting above knees.',
    movementSequence: [
      'Lower heels gently below ankle neutral for a 1-second stretch.',
      'Drive upward through big toe pad lifting knees/load smoothly.',
      'Pause 1 second at peak contraction before slow descent.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'calf_raise_seated',
    equipmentProp: 'bench',
    mistakes: ['Bouncing weights with hip momentum', 'Cutting the top squeeze short'],
    safety: 'Use moderate weight and control every inch of ankle range.',
    beginnerModification: 'Perform bodyweight seated raises without external load.',
    equipmentFreeAlternative: 'Calf Raises',
  },
  {
    name: 'Step-Ups',
    isOriginalLibraryItem: false,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes', 'Functional'],
    equipmentTags: ['Bodyweight', 'Dumbbell'],
    primaryMuscles: ['Quadriceps', 'Gluteus Maximus'],
    secondaryMuscles: ['Gluteus Medius', 'Calves', 'Core'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['calves', 'core'],
    requiredEquipment: 'Bench or Step Box (Bodyweight or Dumbbells)',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 each leg',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale driving up through the top heel; inhale lowering back foot slowly.',
    safeRangeOfMotion: 'Box height putting lead thigh near parallel (never higher than hip crease mobility allows).',
    startingPosture: 'Stand facing sturdy bench holding dumbbells at sides, full foot planted squarely on top.',
    movementSequence: [
      'Lean torso slightly forward over lead foot and drive straight up without pushing off rear toes.',
      'Stand tall atop box squeezing lead glute without slamming trailing foot.',
      'Lower trailing foot slowly for 2 seconds keeping lead knee aligned.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'step_up',
    equipmentProp: 'bench',
    mistakes: ['Springing off the bottom foot', 'Letting the lead knee collapse inward'],
    safety: 'Ensure the bench or plyo box is stable and non-slip.',
    beginnerModification: 'Use a low 20–30 cm step and bodyweight only.',
    equipmentFreeAlternative: 'Reverse Lunges',
  },
  {
    name: 'Push-Ups',
    aliases: ['Push-ups'],
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Chest', 'Triceps', 'Shoulders', 'Core'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Pectoralis Major', 'Triceps'],
    secondaryMuscles: ['Anterior Deltoids', 'Core'],
    targetMuscleZones: ['chest', 'triceps'],
    secondaryMuscleZones: ['shoulders', 'core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Inhale lowering chest smoothly to mat; exhale pressing palms forcefully away.',
    safeRangeOfMotion: 'Chest 2–3 cm above floor with ~45° elbow tuck and straight plank spine.',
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
    targetMuscleZones: ['chest', 'shoulders'],
    secondaryMuscleZones: ['triceps', 'core'],
    requiredEquipment: 'Bodyweight & Raised Bench',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '60–75 sec',
    breathingTechnique: 'Inhale lowering upper chest under control; exhale pressing cleanly back up.',
    safeRangeOfMotion: 'Upper chest just above mat with rigid core and neutral cervical spine.',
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
    targetMuscleZones: ['shoulders', 'triceps'],
    secondaryMuscleZones: ['upper_back', 'core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    restPeriod: '75 sec',
    breathingTechnique: 'Inhale shifting crown gently forward; exhale pressing back into strong overhead pike.',
    safeRangeOfMotion: 'Controlled head descent to 2–3 cm off mat ahead of hands forming a triangle.',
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
    targetMuscleZones: ['chest', 'triceps'],
    secondaryMuscleZones: ['shoulders'],
    requiredEquipment: 'Barbell & Bench',
    difficulty: 'Intermediate',
    prescription: '4 sets × 6–8 reps',
    restPeriod: '120 sec',
    breathingTechnique: 'Inhale bracing upper back as bar lowers to chest; exhale pressing cleanly up.',
    safeRangeOfMotion: 'Controlled light touch at mid-to-lower sternum with shoulders pinned back on bench.',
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
    name: 'Cable Chest Fly',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Chest', 'Shoulders'],
    equipmentTags: ['Cable', 'Machine'],
    primaryMuscles: ['Pectoralis Major'],
    secondaryMuscles: ['Anterior Deltoids', 'Biceps Stabilizers'],
    targetMuscleZones: ['chest'],
    secondaryMuscleZones: ['shoulders', 'core'],
    requiredEquipment: 'Dual Cable Pulley',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale sweeping handles together across lower chest; inhale opening wide cleanly.',
    safeRangeOfMotion: 'Open arms only until elbows align gently with torso plane—never overstretch anterior shoulder.',
    startingPosture: 'Split athletic stance centered slightly ahead of cable towers with soft 15° elbow bend.',
    movementSequence: [
      'Sweep arms forward in a wide hugging arc squeezing pecs together at chest midline.',
      'Hold 1 second peak contraction with shoulders depressed away from ears.',
      'Open arms slowly back toward cable line resisting weight stack.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'cable_fly',
    equipmentProp: 'cable',
    mistakes: ['Bending elbows into a press', 'Letting shoulders roll forward at stretch'],
    safety: 'Use controlled weight that preserves fixed elbow angle without shoulder pinch.',
    beginnerModification: 'Step closer to center line or use lighter cable stack pin.',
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
    targetMuscleZones: ['shoulders', 'triceps'],
    secondaryMuscleZones: ['chest', 'core'],
    requiredEquipment: 'Barbell or Dumbbells',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    restPeriod: '90–120 sec',
    breathingTechnique: 'Brace abs & glutes on inhale before pressing; exhale as bar passes forehead to lockout.',
    safeRangeOfMotion: 'Collarbone rack to full stacked overhead elbow lockout over midfoot.',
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
    targetMuscleZones: ['shoulders', 'triceps'],
    secondaryMuscleZones: ['chest', 'upper_back'],
    requiredEquipment: 'Dumbbells & Bench',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '75–90 sec',
    breathingTechnique: 'Exhale pressing dumbbells upward along natural scapular plane; inhale lowering slowly.',
    safeRangeOfMotion: 'Ear-height bottom depth to smooth near-lockout overhead.',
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
    name: 'Lateral Raises',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Shoulders'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Lateral (Medial) Deltoids'],
    secondaryMuscles: ['Upper Traps', 'Supraspinatus'],
    targetMuscleZones: ['shoulders'],
    secondaryMuscleZones: ['upper_back', 'forearms'],
    requiredEquipment: 'Light Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    restPeriod: '45–60 sec',
    breathingTechnique: 'Exhale sweeping dumbbells out to shoulder line; inhale lowering slowly over 2–3 seconds.',
    safeRangeOfMotion: 'Raise arms slightly forward (15–20° scapular plane) up to shoulder height—never shrug past ears.',
    startingPosture: 'Stand tall holding light dumbbells slightly ahead of outer thighs with soft elbows.',
    movementSequence: [
      'Lead outward with elbows lifting hands smoothly in a wide arc to shoulder height.',
      'Pause briefly keeping shoulders depressed away from ears.',
      'Lower smoothly resisting gravity without letting weights bang legs.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View'],
    animationPattern: 'lateral_raise',
    equipmentProp: 'dumbbells',
    mistakes: ['Swinging hips to heave weights up', 'Shrugging traps above shoulders'],
    safety: 'Choose lighter weight you can pause cleanly at horizontal shoulder level.',
    beginnerModification: 'Bend elbows slightly more or perform one arm at a time.',
    equipmentFreeAlternative: 'Pike Push-Ups',
  },
  {
    name: 'Cable Face Pull',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Shoulders', 'Back', 'Functional'],
    equipmentTags: ['Cable', 'Machine'],
    primaryMuscles: ['Rear Deltoids', 'External Rotators', 'Mid-Traps'],
    secondaryMuscles: ['Rhomboids', 'Biceps'],
    targetMuscleZones: ['shoulders', 'upper_back'],
    secondaryMuscleZones: ['biceps', 'forearms'],
    requiredEquipment: 'Cable Pulley with Rope Attachment',
    difficulty: 'Beginner',
    prescription: '3 sets × 15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale pulling rope toward bridge of nose/forehead; inhale extending forward under control.',
    safeRangeOfMotion: 'Full scapular protraction forward to external-rotated "double biceps" finish beside ears.',
    startingPosture: 'Split athletic stance facing upper-chest cable pulley gripping rope with thumbs pointing back.',
    movementSequence: [
      'Draw shoulder blades back and pull rope ends apart toward forehead/ears.',
      'Rotate thumbs backward so knuckles finish slightly behind elbows.',
      'Pause 1 second squeezing rear delts, then extend smoothly forward.',
    ],
    recommendedViews: ['3/4 Studio View', 'Side View', 'Rear View'],
    animationPattern: 'cable_face_pull',
    equipmentProp: 'cable',
    mistakes: ['Leaning back heavily to yank the stack', 'Elbows dropping below wrists'],
    safety: 'Keep load moderate for clean external shoulder rotation without lower-back sway.',
    beginnerModification: 'Perform Seated Resistance Band Pull-Apart.',
    equipmentFreeAlternative: 'Resistance Band Pull-Apart',
  },
  {
    name: 'Tricep Dips',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Triceps', 'Chest', 'Shoulders'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Triceps Brachii'],
    secondaryMuscles: ['Anterior Deltoids', 'Lower Chest'],
    targetMuscleZones: ['triceps'],
    secondaryMuscleZones: ['chest', 'shoulders'],
    requiredEquipment: 'Bench or Dip Bars',
    difficulty: 'Intermediate',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '60–75 sec',
    breathingTechnique: 'Inhale lowering hips straight down; exhale pressing palms firmly to elbow lockout.',
    safeRangeOfMotion: 'Upper arms parallel to floor (90° elbow bend); stop earlier if front shoulder pinches.',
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
    name: 'Cable Tricep Pushdown',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Triceps'],
    equipmentTags: ['Cable', 'Machine'],
    primaryMuscles: ['Triceps Brachii'],
    secondaryMuscles: ['Forearms', 'Core'],
    targetMuscleZones: ['triceps'],
    secondaryMuscleZones: ['forearms', 'core'],
    requiredEquipment: 'High Cable Pulley with Straight Bar or Rope',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale locking elbows cleanly downward; inhale flexing elbows slowly to chest height.',
    safeRangeOfMotion: 'Upper arms pinned beside ribs moving purely from ~115° elbow bend to straight lockout.',
    startingPosture: 'Stand tall slight hip hinge gripping overhead cable handle with elbows tucked tightly to ribs.',
    movementSequence: [
      'Pin upper arms motionless against torso and press handle smoothly downward.',
      'Fully extend elbows squeezing lateral and long triceps heads for 1 beat.',
      'Control cable back upward just past 90° elbow flexion without flaring shoulders.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'cable_pushdown',
    equipmentProp: 'cable',
    mistakes: ['Elbows drifting forward and backward', 'Using body weight to press down'],
    safety: 'Keep wrists neutral and upper arms locked quietly at your sides.',
    beginnerModification: 'Use lighter pin stack and shorter top range.',
    equipmentFreeAlternative: 'Tricep Dips',
  },
  {
    name: 'Dumbbell Bicep Curls',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Biceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Biceps Brachii', 'Brachialis'],
    secondaryMuscles: ['Forearms'],
    targetMuscleZones: ['biceps'],
    secondaryMuscleZones: ['forearms'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 12–15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale curling dumbbells cleanly toward shoulders; inhale lowering over 2–3 seconds.',
    safeRangeOfMotion: 'Full straight-arm stretch at bottom to peak elbow flexion without swinging shoulders.',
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
    name: 'Hammer Curls',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Biceps', 'Forearms'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Brachialis', 'Brachioradialis', 'Biceps'],
    secondaryMuscles: ['Wrist Flexors & Extensors'],
    targetMuscleZones: ['biceps', 'forearms'],
    secondaryMuscleZones: ['shoulders'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale lifting neutral-grip thumbs toward front delts; inhale lowering slowly.',
    safeRangeOfMotion: 'Neutral palms facing inward throughout full extension to controlled top pause.',
    startingPosture: 'Stand tall holding dumbbells at sides with neutral hammer grip (palms facing torso).',
    movementSequence: [
      'Keep elbows quiet beside ribs and curl thumbs smoothly toward shoulders.',
      'Squeeze outer upper arm and forearm tightly for 1 second at top.',
      'Lower deliberately over 2 seconds to full straight-arm tension.',
    ],
    recommendedViews: ['Side View', 'Front View', '3/4 Studio View'],
    animationPattern: 'hammer_curl',
    equipmentProp: 'dumbbells',
    mistakes: ['Rotating wrists upward mid-rep', 'Leaning back with momentum'],
    safety: 'Keep wrists straight and elbows pinned quietly against torso.',
    beginnerModification: 'Perform alternating one-arm reps with lighter weight.',
    equipmentFreeAlternative: null,
  },
  {
    name: 'Wrist Curls',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Forearms'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Forearm Wrist Flexors'],
    secondaryMuscles: ['Grip Stabilizers'],
    targetMuscleZones: ['forearms'],
    secondaryMuscleZones: [],
    requiredEquipment: 'Light Dumbbells & Bench',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale curling palms smoothly upward; inhale uncurling slowly down to fingertips.',
    safeRangeOfMotion: 'Comfortable wrist extension down to full controlled wrist flexion without forearm lift.',
    startingPosture: 'Seated leaning slightly forward with forearms supported flat along thighs or bench, palms up.',
    movementSequence: [
      'Allow dumbbells to roll gently toward finger joints extending wrists downward.',
      'Curl fingers and flex wrists smoothly upward squeezing inner forearms.',
      'Lower slowly over 2 seconds keeping elbows/forearms anchored flat.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'wrist_curl',
    equipmentProp: 'dumbbells',
    mistakes: ['Lifting forearms off support', 'Using excessive load that strains tendons'],
    safety: 'Use light weight and stop immediately if inner wrist or elbow tendon feels strained.',
    beginnerModification: 'Use very light 2–4 kg dumbbells with slow tempo.',
    equipmentFreeAlternative: null,
  },
  {
    name: "Farmer's Walk",
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Forearms', 'Functional', 'Full body', 'Core'],
    equipmentTags: ['Dumbbell', 'Kettlebell'],
    primaryMuscles: ['Forearms & Grip', 'Upper Traps', 'Core'],
    secondaryMuscles: ['Glutes', 'Calves', 'Shoulders'],
    targetMuscleZones: ['forearms', 'upper_back', 'core'],
    secondaryMuscleZones: ['glutes', 'calves'],
    requiredEquipment: 'Heavy Dumbbells or Kettlebells',
    difficulty: 'Beginner',
    prescription: '3 sets × 30–40m walk',
    restPeriod: '75 sec',
    breathingTechnique: 'Steady rhythmic nasal breaths maintaining tight core brace on every step.',
    safeRangeOfMotion: 'Tall stacked ribcage over pelvis with shoulders packed down and neutral stride.',
    startingPosture: 'Stand tall holding weights evenly at sides with shoulder blades down and chest proud.',
    movementSequence: [
      'Pack lats down and brace midsection firmly before taking first stride.',
      'Walk crisp, even heel-to-toe steps keeping weights quiet beside hips.',
      'Set weights down with clean squat hinge rather than rounding spine.',
    ],
    recommendedViews: ['3/4 Studio View', 'Front View', 'Side View'],
    animationPattern: 'farmers_walk',
    equipmentProp: 'dumbbells',
    mistakes: ['Letting shoulders round forward', 'Weights swinging into thighs'],
    safety: 'Keep lane clear and squat cleanly to pick up and lower heavy weights.',
    beginnerModification: 'Use lighter dumbbells for 20-second stationary hold or walk.',
    equipmentFreeAlternative: 'Plank Hold',
  },
  {
    name: 'Dumbbell Rows',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Latissimus Dorsi', 'Rhomboids'],
    secondaryMuscles: ['Biceps', 'Rear Deltoids'],
    targetMuscleZones: ['lats', 'upper_back'],
    secondaryMuscleZones: ['biceps', 'forearms'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Beginner',
    prescription: '3 sets × 12 each side',
    restPeriod: '75 sec',
    breathingTechnique: 'Exhale pulling elbows toward hips; inhale lowering dumbbells into full lat stretch.',
    safeRangeOfMotion: 'Dead-hang shoulder stretch to elbows cleanly aligned with ribcage—no torso twist.',
    startingPosture: 'Hinged at ~45° torso angle with flat spine and dumbbells hanging below shoulders.',
    movementSequence: [
      'Pull elbows back smoothly toward hip pockets leading with shoulder blades.',
      'Pause at rib height feeling upper-back squeeze.',
      'Extend arms back smoothly without letting shoulders round forward.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View', 'Rear View'],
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
    targetMuscleZones: ['lats', 'upper_back'],
    secondaryMuscleZones: ['biceps', 'forearms'],
    requiredEquipment: 'Barbell',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    restPeriod: '90–120 sec',
    breathingTechnique: 'Inhale bracing core in hinge; exhale rowing bar to lower ribs without standing upright.',
    safeRangeOfMotion: 'Full straight-arm hang over midfoot up to light lower-rib touch with neutral lumbar.',
    startingPosture: 'Hinge to ~45° holding barbell over midfoot with flat lower back.',
    movementSequence: [
      'Initiate by drawing shoulder blades back and rowing bar to lower chest/navel.',
      'Hold torso angle steady without bobbing upward.',
      'Lower bar to full arm extension maintaining neutral spine.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View', 'Rear View'],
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
    muscleTags: ['Back', 'Core', 'Biceps', 'Functional'],
    equipmentTags: ['Dumbbell'],
    primaryMuscles: ['Lats', 'Rhomboids', 'Anti-Rotation Core'],
    secondaryMuscles: ['Shoulders', 'Biceps'],
    targetMuscleZones: ['lats', 'core', 'upper_back'],
    secondaryMuscleZones: ['biceps', 'shoulders'],
    requiredEquipment: 'Dumbbells',
    difficulty: 'Advanced',
    prescription: '3 sets × 8 each arm',
    restPeriod: '75–90 sec',
    breathingTechnique: 'Exhale rowing elbow to hip while bracing hips square; inhale setting dumbbell down softly.',
    safeRangeOfMotion: 'Elbow rows smoothly to hip height without pelvis twisting sideways.',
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
    name: 'Seated Cable Row',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Cable', 'Machine'],
    primaryMuscles: ['Mid-Back Rhomboids', 'Latissimus Dorsi'],
    secondaryMuscles: ['Biceps', 'Rear Deltoids', 'Forearms'],
    targetMuscleZones: ['upper_back', 'lats'],
    secondaryMuscleZones: ['biceps', 'forearms'],
    requiredEquipment: 'Seated Cable Row Station',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '75–90 sec',
    breathingTechnique: 'Exhale drawing handle to lower sternum; inhale extending forward into controlled scapular stretch.',
    safeRangeOfMotion: 'Tall upright spine throughout—extend shoulders forward smoothly without lumbar rounding.',
    startingPosture: 'Seated with knees softly bent against footplate, upright spine and chest proud.',
    movementSequence: [
      'Initiate by retracting shoulder blades together while keeping torso vertical.',
      'Pull handle smoothly to lower ribcage keeping elbows close to sides.',
      'Extend arms forward slowly maintaining neutral lower back.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View', 'Rear View'],
    animationPattern: 'cable_row',
    equipmentProp: 'cable',
    mistakes: ['Swinging torso backward like a lever', 'Shrugging shoulders toward ears'],
    safety: 'Keep lower back tall and avoid jerking heavy cable stacks.',
    beginnerModification: 'Perform Resistance Band Rows seated on floor.',
    equipmentFreeAlternative: 'Resistance Band Rows',
  },
  {
    name: 'Lat Pulldown',
    isOriginalLibraryItem: true,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Cable', 'Machine'],
    primaryMuscles: ['Latissimus Dorsi'],
    secondaryMuscles: ['Biceps', 'Lower Traps', 'Rhomboids'],
    targetMuscleZones: ['lats'],
    secondaryMuscleZones: ['upper_back', 'biceps'],
    requiredEquipment: 'Lat Pulldown Machine',
    difficulty: 'Beginner',
    prescription: '3 sets × 10–12 reps',
    restPeriod: '75–90 sec',
    breathingTechnique: 'Exhale driving elbows down to upper chest; inhale reaching overhead into full stretch.',
    safeRangeOfMotion: 'Overhead stretch to upper-collarbone level in front of face—never behind the neck.',
    startingPosture: 'Seated with knees anchored under pads, wide overhand grip reaching overhead.',
    movementSequence: [
      'Depress shoulders downward first before bending elbows.',
      'Pull bar smoothly toward upper chest keeping chest proud.',
      'Control bar overhead into full lat stretch without shrugging neck.',
    ],
    recommendedViews: ['Front View', 'Side View', 'Rear View'],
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
    muscleTags: ['Back', 'Biceps', 'Functional'],
    equipmentTags: ['Pull-Up Bar', 'Bodyweight'],
    primaryMuscles: ['Latissimus Dorsi', 'Biceps'],
    secondaryMuscles: ['Mid-Traps', 'Forearms', 'Core'],
    targetMuscleZones: ['lats', 'biceps'],
    secondaryMuscleZones: ['upper_back', 'forearms', 'core'],
    requiredEquipment: 'Pull-Up Bar',
    difficulty: 'Intermediate',
    prescription: '4 sets × 8–10 reps',
    restPeriod: '90–120 sec',
    breathingTechnique: 'Exhale driving chest toward bar; inhale lowering smoothly over 2 seconds.',
    safeRangeOfMotion: 'Active straight-arm hang (shoulders packed) to chin clearly above bar level.',
    startingPosture: 'Dead hang outside shoulder width with ribs braced and ankles crossed cleanly.',
    movementSequence: [
      'Pull shoulder blades down and drive elbows smoothly down to ribs.',
      'Clear chin over bar cleanly without craning neck upward.',
      'Lower smoothly to straight-arm hang over 2 seconds.',
    ],
    recommendedViews: ['Front View', 'Rear View', 'Side View'],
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
    targetMuscleZones: ['core'],
    secondaryMuscleZones: ['forearms', 'lats'],
    requiredEquipment: 'Pull-Up Bar',
    difficulty: 'Advanced',
    prescription: '3 sets × 12 reps',
    restPeriod: '60–75 sec',
    breathingTechnique: 'Exhale curling pelvis and legs upward; inhale lowering legs slowly to prevent swing.',
    safeRangeOfMotion: 'Dead-hang vertical leg position up to hip-height or higher pelvic curl without body swing.',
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
    targetMuscleZones: ['core'],
    secondaryMuscleZones: ['shoulders', 'glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 45 sec',
    restPeriod: '45 sec',
    breathingTechnique: 'Steady calm diaphragmatic breaths while maintaining circumferential abdominal brace.',
    safeRangeOfMotion: 'Straight neutral beam from ears through hips to heels—stop if lumbar sags.',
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
    muscleTags: ['Core', 'Abs', 'Triceps', 'Shoulders', 'Functional'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Core', 'Triceps', 'Shoulders'],
    secondaryMuscles: ['Chest', 'Obliques'],
    targetMuscleZones: ['core', 'triceps', 'shoulders'],
    secondaryMuscleZones: ['chest'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '3 sets × 8–10 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale pressing up to high plank; inhale descending smoothly back onto forearms.',
    safeRangeOfMotion: 'Square pelvic alignment from forearm plank up to full palm-stacked plank.',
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
    targetMuscleZones: ['core'],
    secondaryMuscleZones: ['shoulders', 'quads'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 10 each side',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale gently extending opposite arm and leg; inhale returning to 90° tabletop.',
    safeRangeOfMotion: 'Extend limbs only as low as lower back stays gently pressed flat to the mat.',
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
    targetMuscleZones: ['core'],
    secondaryMuscleZones: ['quads'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 reps',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale smoothly with every ribcage rotation; avoid shallow breath holding.',
    safeRangeOfMotion: 'Shoulder blades lift smoothly off mat rotating chest toward knee—never pull neck.',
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
    targetMuscleZones: ['core'],
    secondaryMuscleZones: ['shoulders'],
    requiredEquipment: 'Bodyweight or Light Weight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 twists',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale on each thoracic twist left and right; keep chest proud and spine long.',
    safeRangeOfMotion: 'Controlled ~45° thoracic rotation side-to-side without rounding lower back.',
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
    muscleTags: ['Cardio', 'Core', 'Abs', 'Full body', 'Functional'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Cardiorespiratory System', 'Core'],
    secondaryMuscles: ['Shoulders', 'Hip Flexors'],
    targetMuscleZones: ['core', 'quads'],
    secondaryMuscleZones: ['shoulders', 'calves'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    restPeriod: '45 sec',
    breathingTechnique: 'Rhythmic steady breathing synced with alternating knee drives.',
    safeRangeOfMotion: 'Hands stacked cleanly beneath shoulders with level hips throughout sprint steps.',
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
    targetMuscleZones: ['quads', 'calves', 'core'],
    secondaryMuscleZones: ['glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    restPeriod: '45 sec',
    breathingTechnique: 'Quick rhythmic inhales and exhales keeping upright posture and relaxed shoulders.',
    safeRangeOfMotion: 'Hip-level knee drive with soft ball-of-foot rebound rather than heel stomping.',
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
    targetMuscleZones: ['shoulders', 'calves'],
    secondaryMuscleZones: ['quads', 'core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 30 sec',
    restPeriod: '30–45 sec',
    breathingTechnique: 'Inhale sweeping arms overhead; exhale returning cleanly back to neutral stance.',
    safeRangeOfMotion: 'Shoulder-width soft-knee hops paired with smooth overhead arm arc.',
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
    muscleTags: ['Full body', 'Cardio', 'Chest', 'Functional'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Full Body Conditioning', 'Quadriceps', 'Chest'],
    secondaryMuscles: ['Core', 'Shoulders'],
    targetMuscleZones: ['quads', 'chest', 'core'],
    secondaryMuscleZones: ['shoulders', 'triceps', 'calves'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Intermediate',
    prescription: '4 sets × 10 reps',
    restPeriod: '60–75 sec',
    breathingTechnique: 'Inhale squatting down; exhale stepping/snapping feet forward and jumping cleanly.',
    safeRangeOfMotion: 'Firm plank without low-back sag, smooth squat transition, soft toe landing.',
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
    targetMuscleZones: ['upper_back', 'core'],
    secondaryMuscleZones: ['lats', 'shoulders'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 10 breaths',
    restPeriod: '30 sec',
    breathingTechnique: 'Slow 4-second inhale into Cow arch; unhurried 4-second exhale rounding into Cat.',
    safeRangeOfMotion: 'Gentle pain-free spinal flexion and extension led smoothly by breath.',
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
    targetMuscleZones: ['lats', 'upper_back'],
    secondaryMuscleZones: ['shoulders', 'glutes'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 45 sec',
    restPeriod: '30 sec',
    breathingTechnique: 'Deep diaphragmatic nasal inhales expanding back ribs; long slow exhales softening hips.',
    safeRangeOfMotion: 'Relaxed hip flexion toward heels within comfortable knee and shoulder range.',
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
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['core'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 30 sec each',
    restPeriod: '30 sec',
    breathingTechnique: 'Inhale tall upright posture; exhale tucking pelvis slightly to deepen front-hip release.',
    safeRangeOfMotion: 'Mild-to-moderate stretch across front hip without hyperextending lower back.',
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
    targetMuscleZones: ['hamstrings', 'calves'],
    secondaryMuscleZones: ['upper_back'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 40 sec',
    restPeriod: '30 sec',
    breathingTechnique: 'Inhale lengthening spine tall; exhale hinging softly at hips without forcing stretch.',
    safeRangeOfMotion: 'Comfortable posterior-chain tension with knees softly unlocked if hamstrings are tight.',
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
    muscleTags: ['Mobility', 'Stretching', 'Full body', 'Legs', 'Functional'],
    equipmentTags: ['Bodyweight'],
    primaryMuscles: ['Hip Flexors', 'Thoracic Spine', 'Hamstrings'],
    secondaryMuscles: ['Shoulders', 'Glutes'],
    targetMuscleZones: ['quads', 'hamstrings', 'upper_back'],
    secondaryMuscleZones: ['glutes', 'shoulders'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '2 sets × 6 each side',
    restPeriod: '30 sec',
    breathingTechnique: 'Inhale dropping elbow toward ankle; exhale opening chest skyward in thoracic twist.',
    safeRangeOfMotion: 'Smooth lunging hip opener followed by pain-free mid-back rotation.',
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
    targetMuscleZones: ['upper_back', 'glutes'],
    secondaryMuscleZones: ['lats', 'hamstrings'],
    requiredEquipment: 'Bodyweight',
    difficulty: 'Beginner',
    prescription: '3 sets × 20 sec',
    restPeriod: '45 sec',
    breathingTechnique: 'Breathe evenly throughout the hold while keeping chin neutral and glutes engaged.',
    safeRangeOfMotion: 'Gentle 5–10 cm lift of chest and heels off mat—avoid jamming lumbar spine.',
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
    aliases: ['Band Pull-Aparts', 'Resistance Band Pull-Aparts'],
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Back', 'Shoulders'],
    equipmentTags: ['Resistance band'],
    primaryMuscles: ['Rear Deltoids', 'Rhomboids', 'Mid-Traps'],
    secondaryMuscles: ['Triceps'],
    targetMuscleZones: ['upper_back', 'shoulders'],
    secondaryMuscleZones: ['triceps', 'forearms'],
    requiredEquipment: 'Resistance Band',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    restPeriod: '45 sec',
    breathingTechnique: 'Exhale squeezing shoulder blades together as band opens; inhale returning slowly.',
    safeRangeOfMotion: 'Chest-height horizontal sweep until band lightly touches upper sternum.',
    startingPosture: 'Stand tall holding resistance band shoulder-width at chest level with straight arms.',
    movementSequence: [
      'Pull shoulder blades gently back and sweep hands outward stretching band horizontally.',
      'Touch band lightly across upper sternum squeezing upper back cleanly.',
      'Return smoothly under control resisting snapback.',
    ],
    recommendedViews: ['Front View', '3/4 Studio View', 'Rear View'],
    animationPattern: 'band_pull_apart',
    equipmentProp: 'band',
    mistakes: ['Shrugging shoulders toward ears', 'Flaring lower ribs'],
    safety: 'Use light tension and keep wrists neutral.',
    beginnerModification: 'Hold wider on the band for lighter resistance.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Resistance Band Rows',
    isOriginalLibraryItem: false,
    category: 'upper_body',
    muscleTags: ['Back', 'Biceps'],
    equipmentTags: ['Resistance band'],
    primaryMuscles: ['Latissimus Dorsi', 'Rhomboids'],
    secondaryMuscles: ['Biceps', 'Rear Deltoids', 'Forearms'],
    targetMuscleZones: ['lats', 'upper_back'],
    secondaryMuscleZones: ['biceps', 'forearms'],
    requiredEquipment: 'Resistance Band',
    difficulty: 'Beginner',
    prescription: '3 sets × 15 reps',
    restPeriod: '60 sec',
    breathingTechnique: 'Exhale rowing elbows cleanly beside ribs; inhale extending forward under tension.',
    safeRangeOfMotion: 'Extended forward reach to thumbs beside lower ribs without shoulder shrug.',
    startingPosture: 'Seated tall with band looped squarely around arches of feet and neutral back.',
    movementSequence: [
      'Sit upright bracing core and pull shoulder blades backward.',
      'Row elbows straight back brushing ribs and hold 1-second upper-back squeeze.',
      'Extend smoothly forward maintaining constant tension on band.',
    ],
    recommendedViews: ['Side View', '3/4 Studio View'],
    animationPattern: 'band_row',
    equipmentProp: 'band',
    mistakes: ['Rounding lower back forward', 'Band slipping off narrow arch'],
    safety: 'Loop band securely around midfoot soles and wear athletic shoes.',
    beginnerModification: 'Hold closer to feet or use lighter tension band.',
    equipmentFreeAlternative: 'Superman Holds',
  },
  {
    name: 'Banded Glute Bridge',
    isOriginalLibraryItem: false,
    category: 'lower_body',
    muscleTags: ['Glutes', 'Legs'],
    equipmentTags: ['Resistance band'],
    primaryMuscles: ['Gluteus Maximus', 'Gluteus Medius'],
    secondaryMuscles: ['Hamstrings', 'Core'],
    targetMuscleZones: ['glutes'],
    secondaryMuscleZones: ['hamstrings', 'core'],
    requiredEquipment: 'Mini Loop Resistance Band',
    difficulty: 'Beginner',
    prescription: '3 sets × 15–20 reps',
    restPeriod: '45–60 sec',
    breathingTechnique: 'Exhale driving through heels and pressing knees gently outward against band; inhale lowering.',
    safeRangeOfMotion: 'Flat shoulder-to-knee ramp at peak glute contraction without lower-back arch.',
    startingPosture: 'Supine on mat with mini-band above knees, shins vertical and heels anchored.',
    movementSequence: [
      'Press knees gently outward into band alignment before lifting hips.',
      'Drive through heels squeezing glutes to full horizontal hip extension.',
      'Pulse knees slightly outward cleanly for 1 beat, then lower smoothly.',
    ],
    recommendedViews: ['3/4 Studio View', 'Front View', 'Side View'],
    animationPattern: 'band_glute_bridge',
    equipmentProp: 'band',
    mistakes: ['Knees collapsing inward inside band', 'Overarching lumbar spine'],
    safety: 'Keep ribcage softly knitted toward pelvis at the top.',
    beginnerModification: 'Remove band for standard bodyweight Glute Bridge.',
    equipmentFreeAlternative: 'Glute Bridge',
  },
  {
    name: 'Leg Press Machine',
    isOriginalLibraryItem: false,
    category: 'lower_body',
    muscleTags: ['Legs', 'Glutes'],
    equipmentTags: ['Machine'],
    primaryMuscles: ['Quadriceps', 'Glutes'],
    secondaryMuscles: ['Hamstrings', 'Calves'],
    targetMuscleZones: ['quads', 'glutes'],
    secondaryMuscleZones: ['hamstrings', 'calves'],
    requiredEquipment: 'Leg Press Machine',
    difficulty: 'Beginner',
    prescription: '4 sets × 10–12 reps',
    restPeriod: '90 sec',
    breathingTechnique: 'Inhale lowering sled under control; exhale driving platform smoothly up before full knee snap.',
    safeRangeOfMotion: '90–100° knee flexion keeping tailbone & lower back pinned firmly to seat pad.',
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

export const EXERCISE_BY_NAME: Record<string, ExerciseSpec> = (() => {
  const map: Record<string, ExerciseSpec> = {};
  for (const item of EXERCISE_DATABASE) {
    map[item.name] = item;
    if (item.aliases) {
      for (const alias of item.aliases) {
        map[alias] = item;
      }
    }
  }
  return map;
})();

export function findExerciseSpec(name: string): ExerciseSpec | undefined {
  if (!name) return undefined;
  const direct = EXERCISE_BY_NAME[name];
  if (direct) return direct;
  const normalized = name.trim().toLowerCase();
  return EXERCISE_DATABASE.find(
    ex =>
      ex.name.toLowerCase() === normalized ||
      ex.aliases?.some(alias => alias.toLowerCase() === normalized),
  );
}

export const ALL_LIBRARY_CATEGORIES = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Legs',
  'Glutes',
  'Calves',
  'Abs',
  'Core',
  'Cardio',
  'Full body',
  'Functional',
  'Stretching',
  'Mobility',
  'Bodyweight',
  'Dumbbell',
  'Barbell',
  'Cable',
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
    `Breathing & Safe ROM: ${spec.breathingTechnique} | Safe ROM: ${spec.safeRangeOfMotion}`,
    `Safety & Mistakes Avoided: Avoid ${spec.mistakes.join('; ')}.`,
  ].join('\n');
}

export type DemonstrationTier =
  | 'photorealistic_ai_video'
  | 'verified_footage'
  | 'validated_3d_fallback'
  | 'rejected';

export type RealVideoCoverageStatus =
  | 'verified_both'
  | 'verified_male_only'
  | 'verified_female_only'
  | 'custom_verified'
  | 'temporarily_unverified'
  | 'excluded_mismatch'
  | 'broken'
  | 'rejected'
  | 'missing_footage';

export type VideoUnavailableReason =
  | 'missing_footage'
  | 'excluded_mismatch'
  | 'rejected'
  | 'rate_limited'
  | 'timeout'
  | 'unsupported_format'
  | 'broken'
  | 'gender_not_available';

export interface LiveClipVerificationInfo {
  ok: boolean;
  availability: 'verified' | 'temporarily_unverified' | 'unavailable';
  reason: 'ok' | 'rate_limited' | 'timeout' | 'unsupported_format' | 'http_error' | 'network_error';
  httpStatus?: number | null;
  contentType?: string | null;
}

export type LiveClipVerificationMap = Record<string, LiveClipVerificationInfo>;

export interface EffectiveVideoResolution {
  spec: ExerciseSpec;
  hasPlayableVideo: boolean;
  activeVideoUrl: string | null;
  thumbnailUrl: string | null;
  sourceLabel: string;
  demonstrationTier: DemonstrationTier;
  isCloseVariationFootage: boolean;
  badgeTone: 'existing' | 'custom' | 'animated3d' | 'flagged';
  status: VideoAdminStatus;
  attribution: string | null;
  videoMatchNote: string | null;
  biomechanicalFlags: string[];
  rejectionReasons: string[];
  briefValidated: boolean;
  linkCheckStatus: 'unchecked' | 'ok' | 'rate_limited' | 'timeout' | 'unsupported_format' | 'error';
  unavailableReason: VideoUnavailableReason | null;
  preferredGenderMissingVideo: boolean;
  otherAvailableGenders: ('male' | 'female')[];
  // Option A: Real Human Instructor Video Engine fields
  instructorVideos: InstructorVideoClip[];
  activeInstructor: InstructorVideoClip | null;
  availableGenders: ('male' | 'female')[];
  missingGenders: ('male' | 'female')[];
  realVideoCoverageStatus: RealVideoCoverageStatus;
  excludedVideoNote: string | null;
  missingAssetSpecification: string;
}

export function buildMissingVideoRequirements(
  spec: ExerciseSpec,
  missingGenders: ('male' | 'female')[] = ['male', 'female'],
): string {
  const genderLabel =
    missingGenders.length === 2
      ? 'Male & Female real human instructors'
      : missingGenders[0] === 'male'
      ? 'Male real human instructor (Female already covered)'
      : 'Female real human instructor (Male already covered)';
  return [
    `Needed: ${genderLabel}`,
    `Exercise: ${spec.name} (${spec.requiredEquipment})`,
    `Framing: Full-body head-to-feet visible (${spec.recommendedViews.slice(0, 2).join(' + ')})`,
    `Sequence: ${spec.startingPosture} -> ${spec.movementSequence[0] ?? 'Full ROM rep'} -> controlled return`,
  ].join(' · ');
}

export function resolveExerciseVideo(
  spec: ExerciseSpec,
  adminRecord?: ExerciseVideoAdminRecord,
  preferredGender: 'male' | 'female' | 'any' = 'any',
  preferredClipId?: string | null,
  liveClipStatuses?: LiveClipVerificationMap,
): EffectiveVideoResolution {
  const customClips: InstructorVideoClip[] = [];
  const customFallbackGender: 'male' | 'female' =
    preferredGender === 'female' ? 'female' : 'male';
  if (isSafeVideoUrl(adminRecord?.customMaleVideoUrl)) {
    customClips.push({
      id: `${spec.id}-custom-male`,
      gender: 'male',
      instructorName: 'Male Instructor (Custom Studio)',
      angleLabel: 'Studio Upload',
      videoUrl: adminRecord!.customMaleVideoUrl!.trim(),
      thumbnailUrl: spec.existingVideo.thumbnailUrl,
      cameraAngle: spec.recommendedViews[0] ?? '3/4 Studio View',
      durationSec: 10,
      resolution: 'HD',
      attribution: 'Admin-verified custom male instructor video',
      exactEquipmentMatch: true,
      fullBodyVisible: true,
      qcStatus: 'verified',
      qcNotes: 'Admin-verified custom male instructor recording.',
    });
  }
  if (isSafeVideoUrl(adminRecord?.customFemaleVideoUrl)) {
    customClips.push({
      id: `${spec.id}-custom-female`,
      gender: 'female',
      instructorName: 'Female Instructor (Custom Studio)',
      angleLabel: 'Studio Upload',
      videoUrl: adminRecord!.customFemaleVideoUrl!.trim(),
      thumbnailUrl: spec.existingVideo.thumbnailUrl,
      cameraAngle: spec.recommendedViews[0] ?? '3/4 Studio View',
      durationSec: 10,
      resolution: 'HD',
      attribution: 'Admin-verified custom female instructor video',
      exactEquipmentMatch: true,
      fullBodyVisible: true,
      qcStatus: 'verified',
      qcNotes: 'Admin-verified custom female instructor recording.',
    });
  }
  if (customClips.length === 0 && isSafeVideoUrl(adminRecord?.customVideoUrl)) {
    customClips.push({
      id: `${spec.id}-custom-general`,
      gender: customFallbackGender,
      instructorName: 'Verified Custom Instructor',
      angleLabel: 'Custom Studio',
      videoUrl: adminRecord!.customVideoUrl!.trim(),
      thumbnailUrl: spec.existingVideo.thumbnailUrl,
      cameraAngle: spec.recommendedViews[0] ?? '3/4 Studio View',
      durationSec: 10,
      resolution: 'HD',
      attribution: 'Admin-verified custom studio exercise video',
      exactEquipmentMatch: true,
      fullBodyVisible: true,
      qcStatus: 'verified',
      qcNotes: 'Admin-verified custom studio video upload.',
    });
  }

  const verifiedPresetClips = (spec.existingVideo.instructorVideos ?? []).filter(
    c => c.qcStatus === 'verified' && isSafeVideoUrl(c.videoUrl),
  );

  // Merge custom clips (overriding same gender preset if custom added) with preset clips
  const customGenders = new Set(customClips.map(c => c.gender));
  const combinedClips: InstructorVideoClip[] = [
    ...customClips,
    ...verifiedPresetClips.filter(c => !customGenders.has(c.gender)),
  ];

  // Check admin probe state and live server clip verification results
  const adminLinkStatus = adminRecord?.linkCheckStatus ?? 'unchecked';
  const adminBlocksClips =
    adminLinkStatus === 'rate_limited' ||
    adminLinkStatus === 'timeout' ||
    adminLinkStatus === 'unsupported_format' ||
    adminLinkStatus === 'error';

  const isClipLiveAvailable = (clip: InstructorVideoClip): boolean => {
    if (customGenders.has(clip.gender) || clip.id.includes('-custom-')) {
      return !adminBlocksClips;
    }
    if (adminBlocksClips) return false;
    const live = liveClipStatuses?.[clip.id];
    if (!live) return true;
    return live.ok && live.availability === 'verified';
  };

  const playableClips = combinedClips.filter(isClipLiveAvailable);
  const blockedPresetClips = combinedClips.filter(c => !isClipLiveAvailable(c));

  const deriveUnverifiedState = (): {
    linkStatus: EffectiveVideoResolution['linkCheckStatus'];
    reason: VideoUnavailableReason;
    label: string;
    coverage: RealVideoCoverageStatus;
  } => {
    if (adminLinkStatus === 'rate_limited') {
      return {
        linkStatus: 'rate_limited',
        reason: 'rate_limited',
        label: 'Real Video Temporarily Unverified (HTTP 429)',
        coverage: 'temporarily_unverified',
      };
    }
    if (adminLinkStatus === 'timeout') {
      return {
        linkStatus: 'timeout',
        reason: 'timeout',
        label: 'Real Video Temporarily Unverified (Timeout)',
        coverage: 'temporarily_unverified',
      };
    }
    if (adminLinkStatus === 'unsupported_format') {
      return {
        linkStatus: 'unsupported_format',
        reason: 'unsupported_format',
        label: 'Real Video Format Unsupported',
        coverage: 'broken',
      };
    }
    if (adminLinkStatus === 'error') {
      return {
        linkStatus: 'error',
        reason: 'broken',
        label: 'Real Video Link Unavailable',
        coverage: 'broken',
      };
    }
    const firstLiveFail = blockedPresetClips
      .map(c => liveClipStatuses?.[c.id])
      .find(l => l && !l.ok);
    if (firstLiveFail?.reason === 'rate_limited') {
      return {
        linkStatus: 'rate_limited',
        reason: 'rate_limited',
        label: 'Real Video Temporarily Unverified (HTTP 429)',
        coverage: 'temporarily_unverified',
      };
    }
    if (firstLiveFail?.reason === 'timeout') {
      return {
        linkStatus: 'timeout',
        reason: 'timeout',
        label: 'Real Video Temporarily Unverified (Timeout)',
        coverage: 'temporarily_unverified',
      };
    }
    if (firstLiveFail?.reason === 'unsupported_format') {
      return {
        linkStatus: 'unsupported_format',
        reason: 'unsupported_format',
        label: 'Real Video Format Unsupported',
        coverage: 'broken',
      };
    }
    return {
      linkStatus: 'error',
      reason: 'broken',
      label: 'Real Video Link Unavailable',
      coverage: 'broken',
    };
  };

  const availableGenders: ('male' | 'female')[] = (['male', 'female'] as const).filter(g =>
    playableClips.some(c => c.gender === g),
  );
  const missingGenders: ('male' | 'female')[] = (['male', 'female'] as const).filter(
    g => !availableGenders.includes(g),
  );

  const explicitStatus = adminRecord?.status;
  const isBlocked = explicitStatus === 'rejected' || explicitStatus === 'broken';
  const flags = adminRecord?.biomechanicalFlags ?? [];
  const rejectionReasons = flags.filter(
    f =>
      f.toLowerCase().startsWith('rejected:') ||
      f.toLowerCase().includes('posture') ||
      f.toLowerCase().includes('limb') ||
      f.toLowerCase().includes('equipment') ||
      f.toLowerCase().includes('unsafe'),
  );
  const excludedNote = spec.existingVideo.excludedVideoNote ?? null;

  // Never silently switch a user's selected Male/Female trainer preference to another gender.
  const pickActiveClip = (): InstructorVideoClip | null => {
    if (playableClips.length === 0) return null;
    if (preferredGender === 'any') {
      if (preferredClipId) {
        const exact = playableClips.find(c => c.id === preferredClipId);
        if (exact) return exact;
      }
      return playableClips[0] ?? null;
    }
    const genderClips = playableClips.filter(c => c.gender === preferredGender);
    if (genderClips.length === 0) return null;
    if (preferredClipId) {
      const exact = genderClips.find(c => c.id === preferredClipId);
      if (exact) return exact;
    }
    return genderClips[0] ?? null;
  };

  const activeClip = pickActiveClip();
  const preferredGenderMissingVideo =
    preferredGender !== 'any' && playableClips.length > 0 && activeClip === null;
  const otherAvailableGenders =
    preferredGenderMissingVideo ? availableGenders.filter(g => g !== preferredGender) : [];

  if (!isBlocked && customClips.length > 0 && !adminBlocksClips) {
    if (activeClip && (customGenders.has(activeClip.gender) || activeClip.id.includes('-custom-'))) {
      return {
        spec,
        hasPlayableVideo: true,
        activeVideoUrl: activeClip.videoUrl,
        thumbnailUrl: activeClip.thumbnailUrl,
        sourceLabel:
          availableGenders.length === 2
            ? 'Verified Real Human Footage (Male & Female)'
            : `Verified Custom · ${activeClip.instructorName}`,
        demonstrationTier: 'verified_footage',
        isCloseVariationFootage: false,
        badgeTone: 'custom',
        status: explicitStatus ?? 'custom_video',
        attribution: activeClip.attribution,
        videoMatchNote: null,
        biomechanicalFlags: flags,
        rejectionReasons,
        briefValidated: Boolean(adminRecord?.briefValidated),
        linkCheckStatus: adminLinkStatus === 'unchecked' ? 'ok' : adminLinkStatus,
        unavailableReason: null,
        preferredGenderMissingVideo: false,
        otherAvailableGenders: [],
        instructorVideos: playableClips,
        activeInstructor: activeClip,
        availableGenders,
        missingGenders,
        realVideoCoverageStatus: availableGenders.length === 2 ? 'verified_both' : 'custom_verified',
        excludedVideoNote: excludedNote,
        missingAssetSpecification:
          missingGenders.length === 0
            ? 'Complete: Male & Female real human instructor videos verified.'
            : buildMissingVideoRequirements(spec, missingGenders),
      };
    }
  }

  if (!isBlocked && playableClips.length > 0) {
    if (preferredGenderMissingVideo) {
      const preferredLabel = preferredGender === 'female' ? 'Female' : 'Male';
      return {
        spec,
        hasPlayableVideo: false,
        activeVideoUrl: null,
        thumbnailUrl: spec.existingVideo.thumbnailUrl,
        sourceLabel: `3D Guided Demonstration (No ${preferredLabel} Real Video)`,
        demonstrationTier: 'validated_3d_fallback',
        isCloseVariationFootage: false,
        badgeTone: 'animated3d',
        status: explicitStatus ?? 'existing_video',
        attribution: null,
        videoMatchNote: spec.existingVideo.videoMatchNote ?? null,
        biomechanicalFlags: flags,
        rejectionReasons,
        briefValidated: Boolean(adminRecord?.briefValidated),
        linkCheckStatus:
          adminLinkStatus !== 'unchecked'
            ? adminLinkStatus
            : liveClipStatuses && playableClips.some(c => liveClipStatuses[c.id]?.ok)
            ? 'ok'
            : 'unchecked',
        unavailableReason: 'gender_not_available',
        preferredGenderMissingVideo: true,
        otherAvailableGenders,
        instructorVideos: playableClips,
        activeInstructor: null,
        availableGenders,
        missingGenders,
        realVideoCoverageStatus:
          availableGenders[0] === 'male' ? 'verified_male_only' : 'verified_female_only',
        excludedVideoNote: excludedNote,
        missingAssetSpecification: buildMissingVideoRequirements(spec, missingGenders),
      };
    }

    const activeUrl = activeClip?.videoUrl ?? null;
    const isCloseVariation = Boolean(spec.existingVideo.videoMatchNote);
    const hasBoth = availableGenders.length === 2;
    const onlyMale = availableGenders.length === 1 && availableGenders[0] === 'male';
    const coverageStatus: RealVideoCoverageStatus = hasBoth
      ? 'verified_both'
      : onlyMale
      ? 'verified_male_only'
      : 'verified_female_only';

    const sourceLabel = hasBoth
      ? 'Verified Real Human Footage (Male & Female)'
      : onlyMale
      ? 'Verified Real Human Footage · Male Only'
      : 'Verified Real Human Footage · Female Only';

    const resolvedLinkStatus: EffectiveVideoResolution['linkCheckStatus'] =
      adminLinkStatus !== 'unchecked'
        ? adminLinkStatus
        : activeClip && liveClipStatuses?.[activeClip.id]?.ok
        ? 'ok'
        : 'unchecked';

    return {
      spec,
      hasPlayableVideo: Boolean(activeUrl),
      activeVideoUrl: activeUrl,
      thumbnailUrl: activeClip?.thumbnailUrl ?? spec.existingVideo.thumbnailUrl,
      sourceLabel,
      demonstrationTier: 'verified_footage',
      isCloseVariationFootage: isCloseVariation,
      badgeTone: 'existing',
      status: explicitStatus ?? 'existing_video',
      attribution: activeClip?.attribution ?? spec.existingVideo.attribution,
      videoMatchNote: spec.existingVideo.videoMatchNote ?? null,
      biomechanicalFlags: flags,
      rejectionReasons,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: resolvedLinkStatus,
      unavailableReason: null,
      preferredGenderMissingVideo: false,
      otherAvailableGenders: [],
      instructorVideos: playableClips,
      activeInstructor: activeClip,
      availableGenders,
      missingGenders,
      realVideoCoverageStatus: coverageStatus,
      excludedVideoNote: excludedNote,
      missingAssetSpecification:
        missingGenders.length === 0
          ? 'Complete: Male & Female real human instructor videos verified.'
          : buildMissingVideoRequirements(spec, missingGenders),
    };
  }

  // Configured clips exist, but all failed live verification or probe check (429 / timeout / unsupported / broken)
  if (!isBlocked && combinedClips.length > 0 && playableClips.length === 0) {
    const unverified = deriveUnverifiedState();
    return {
      spec,
      hasPlayableVideo: false,
      activeVideoUrl: null,
      thumbnailUrl: null,
      sourceLabel: unverified.label,
      demonstrationTier: unverified.coverage === 'temporarily_unverified' ? 'validated_3d_fallback' : 'rejected',
      isCloseVariationFootage: false,
      badgeTone: 'flagged',
      status: explicitStatus ?? (unverified.coverage === 'broken' ? 'broken' : 'existing_video'),
      attribution: null,
      videoMatchNote: null,
      biomechanicalFlags: flags,
      rejectionReasons,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: unverified.linkStatus,
      unavailableReason: unverified.reason,
      preferredGenderMissingVideo: false,
      otherAvailableGenders: [],
      instructorVideos: [],
      activeInstructor: null,
      availableGenders: [],
      missingGenders: ['male', 'female'],
      realVideoCoverageStatus: unverified.coverage,
      excludedVideoNote: excludedNote,
      missingAssetSpecification: buildMissingVideoRequirements(spec, ['male', 'female']),
    };
  }

  if (
    explicitStatus === 'awaiting_review' ||
    explicitStatus === 'rejected' ||
    explicitStatus === 'broken'
  ) {
    return {
      spec,
      hasPlayableVideo: false,
      activeVideoUrl: null,
      thumbnailUrl: null,
      sourceLabel:
        explicitStatus === 'rejected'
          ? 'Video Rejected by QA'
          : explicitStatus === 'broken'
          ? 'Real Video Link Unavailable'
          : 'Awaiting Real Video QA',
      demonstrationTier: explicitStatus === 'awaiting_review' ? 'validated_3d_fallback' : 'rejected',
      isCloseVariationFootage: false,
      badgeTone: 'flagged',
      status: explicitStatus,
      attribution: null,
      videoMatchNote: null,
      biomechanicalFlags: flags,
      rejectionReasons: rejectionReasons.length > 0 ? rejectionReasons : flags,
      briefValidated: Boolean(adminRecord?.briefValidated),
      linkCheckStatus: adminLinkStatus,
      unavailableReason: explicitStatus === 'rejected' ? 'rejected' : 'broken',
      preferredGenderMissingVideo: false,
      otherAvailableGenders: [],
      instructorVideos: [],
      activeInstructor: null,
      availableGenders: [],
      missingGenders: ['male', 'female'],
      realVideoCoverageStatus: explicitStatus === 'broken' ? 'broken' : 'rejected',
      excludedVideoNote: excludedNote,
      missingAssetSpecification: buildMissingVideoRequirements(spec, ['male', 'female']),
    };
  }

  return {
    spec,
    hasPlayableVideo: false,
    activeVideoUrl: null,
    thumbnailUrl: null,
    sourceLabel: excludedNote ? 'Mismatch Excluded · 3D Guided Demo' : 'No Real Video · 3D Guided Demo',
    demonstrationTier: 'validated_3d_fallback',
    isCloseVariationFootage: false,
    badgeTone: excludedNote ? 'flagged' : 'animated3d',
    status: explicitStatus ?? 'animated_3d',
    attribution: null,
    videoMatchNote: null,
    biomechanicalFlags: flags,
    rejectionReasons,
    briefValidated: Boolean(adminRecord?.briefValidated),
    linkCheckStatus: adminLinkStatus,
    unavailableReason: excludedNote ? 'excluded_mismatch' : 'missing_footage',
    preferredGenderMissingVideo: false,
    otherAvailableGenders: [],
    instructorVideos: [],
    activeInstructor: null,
    availableGenders: [],
    missingGenders: ['male', 'female'],
    realVideoCoverageStatus: excludedNote ? 'excluded_mismatch' : 'missing_footage',
    excludedVideoNote: excludedNote,
    missingAssetSpecification: buildMissingVideoRequirements(spec, ['male', 'female']),
  };
}

export interface LibraryAuditSummary {
  totalExercises: number;
  originalAuditedCount: number;
  photorealisticAiVideos: number;
  verifiedProfessionalFootage: number;
  verifiedBothGenders: number;
  verifiedMaleOnly: number;
  verifiedFemaleOnly: number;
  temporarilyUnverifiedCount: number;
  missingRealVideoCount: number;
  excludedMismatchCount: number;
  validated3dFallbacks: number;
  existingVideosAvailable: number;
  verifiedVideoDemos: number;
  validated3dDemos: number;
  missingDemonstrations: number;
  missingOriginalVideos: number;
  animatedFallbackActive: number;
  awaitingReviewCount: number;
  rejectedCount: number;
  brokenCount: number;
  mismatchedMediaCount: number;
  customApprovedCount: number;
  duplicatePairs: [string, string][];
  categoryCoverage: { category: string; count: number }[];
}

export function computeLibraryAuditSummary(
  records: Record<string, ExerciseVideoAdminRecord>,
  liveClipStatuses?: LiveClipVerificationMap,
): LibraryAuditSummary {
  let photorealisticAiVideos = 0;
  let existingVideosAvailable = 0;
  let verifiedBothGenders = 0;
  let verifiedMaleOnly = 0;
  let verifiedFemaleOnly = 0;
  let temporarilyUnverifiedCount = 0;
  let missingRealVideoCount = 0;
  let excludedMismatchCount = 0;
  let animatedFallbackActive = 0;
  let awaitingReviewCount = 0;
  let rejectedCount = 0;
  let brokenCount = 0;
  let customApprovedCount = 0;
  let missingOriginalVideos = 0;
  let mismatchedMediaCount = 0;

  for (const ex of EXERCISE_DATABASE) {
    const res = resolveExerciseVideo(ex, records[ex.name], 'any', null, liveClipStatuses);
    if (ex.isOriginalLibraryItem && !res.hasPlayableVideo) {
      missingOriginalVideos += 1;
    }
    if (res.realVideoCoverageStatus === 'excluded_mismatch') {
      excludedMismatchCount += 1;
      mismatchedMediaCount += 1;
    }
    if (res.isCloseVariationFootage && res.hasPlayableVideo) {
      mismatchedMediaCount += 1;
    }
    if (res.demonstrationTier === 'photorealistic_ai_video' && res.hasPlayableVideo) {
      photorealisticAiVideos += 1;
    }

    if (res.hasPlayableVideo) {
      if (res.availableGenders.length === 2) verifiedBothGenders += 1;
      else if (res.availableGenders[0] === 'male') verifiedMaleOnly += 1;
      else if (res.availableGenders[0] === 'female') verifiedFemaleOnly += 1;
    } else if (res.realVideoCoverageStatus === 'temporarily_unverified') {
      temporarilyUnverifiedCount += 1;
    } else {
      missingRealVideoCount += 1;
    }

    if (res.status === 'existing_video' && res.hasPlayableVideo) existingVideosAvailable += 1;
    else if (res.status === 'custom_video' && res.hasPlayableVideo) customApprovedCount += 1;
    else if (res.status === 'rejected') rejectedCount += 1;
    else if (res.status === 'awaiting_review') awaitingReviewCount += 1;
    else if (res.status === 'broken' || res.realVideoCoverageStatus === 'broken') brokenCount += 1;
    else animatedFallbackActive += 1;
  }

  const categoryCoverage = ALL_LIBRARY_CATEGORIES.filter(cat => cat !== 'All').map(cat => ({
    category: cat,
    count: EXERCISE_DATABASE.filter(
      ex => ex.muscleTags.includes(cat) || ex.equipmentTags.includes(cat),
    ).length,
  }));

  const verifiedProfessionalFootage = existingVideosAvailable + customApprovedCount;

  return {
    totalExercises: EXERCISE_DATABASE.length,
    originalAuditedCount: EXERCISE_DATABASE.filter(e => e.isOriginalLibraryItem).length,
    photorealisticAiVideos,
    verifiedProfessionalFootage,
    verifiedBothGenders,
    verifiedMaleOnly,
    verifiedFemaleOnly,
    temporarilyUnverifiedCount,
    missingRealVideoCount,
    excludedMismatchCount,
    validated3dFallbacks: animatedFallbackActive + awaitingReviewCount + temporarilyUnverifiedCount,
    existingVideosAvailable,
    verifiedVideoDemos: verifiedProfessionalFootage,
    validated3dDemos: EXERCISE_DATABASE.length,
    missingDemonstrations: missingRealVideoCount + temporarilyUnverifiedCount,
    missingOriginalVideos,
    animatedFallbackActive,
    awaitingReviewCount,
    rejectedCount,
    brokenCount,
    mismatchedMediaCount,
    customApprovedCount,
    duplicatePairs: [['Jump Squats', 'Squat Jumps']],
    categoryCoverage,
  };
}

const PATTERN_BIOMECHANICS_RATIONALE: Record<AnimationPatternKey, string> = {
  squat_barbell:
    'Back-loaded axial resistance creates high knee-extension torque for the quadriceps alongside deep hip-extension demand for the glutes, while spinal erectors and core brace isometrically to keep the bar path stacked over mid-foot.',
  squat_goblet:
    'Anterior load held against the sternum shifts center of mass forward, allowing an upright torso that emphasizes deep quadriceps knee flexion, glute drive out of the bottom, and upper-back/core stabilization.',
  squat_bodyweight:
    'Simultaneous knee and hip flexion against bodyweight recruits the quadriceps and glutes concentrically on ascent, while the core and calves stabilize ankle dorsiflexion and upright balance.',
  squat_jump:
    'Rapid eccentric loading stores elastic energy before explosive triple extension at the hips, knees, and ankles—maximally recruiting fast-twitch fibers across quads, glutes, and calves.',
  split_squat:
    'Rear-foot elevation places nearly all body and dumbbell load onto the front leg in deep flexion, creating an intense unilateral stretch and concentric contraction in the lead glute and quadriceps while abductors stabilize the pelvis.',
  lunge_reverse:
    'Stepping backward shifts braking load safely onto the lead heel, lengthening the lead glute under control before driving upward via knee and hip extension with hamstring and calf balance support.',
  lunge_walking:
    'Dynamic forward weight transfer forces strong eccentric deceleration in the lead quad and glute on every stride, followed by coordinated hip drive and ankle stabilization.',
  step_up:
    'Pressing strictly through an elevated lead foot isolates unilateral knee extension (quadriceps) and deep hip extension (glutes) without rebounding off the trailing leg.',
  rdl_hinge:
    'Keeping a rigid spine and soft knee angle shifts nearly all lever tension onto posterior hip extensors—maximally stretching the hamstrings under load and recruiting the glutes to drive hips forward.',
  kb_swing:
    'Ballistic hip-hinge acceleration trains powerful posterior-chain snap from the glutes and hamstrings, while the lats and deep core brace hard to stop lumbar hyperextension at chest-height float.',
  thruster:
    'Linking a deep front-racked squat seamlessly into an overhead press transfers lower-body leg drive from quads and glutes directly into deltoid shoulder flexion and triceps elbow extension.',
  glute_bridge:
    'A flexed-knee supine position shortens the hamstrings and removes lower-back shear, isolating peak glute maximus contraction at full horizontal hip extension.',
  band_glute_bridge:
    'Combining horizontal hip extension with constant outward knee tension against the mini-band simultaneously activates both the gluteus maximus and lateral glute medius stabilizers.',
  calf_raise:
    'Full ankle plantarflexion with near-straight knees places peak mechanical tension on the biarticular gastrocnemius, supported by the deeper soleus and foot stabilizers.',
  calf_raise_seated:
    'Bending the knees to 90 degrees puts the gastrocnemius in a slackened position, isolating the deeper soleus muscle across the lower calf during loaded ankle plantarflexion.',
  pushup_standard:
    'Horizontal pressing with a suspended plank body creates high mechanical tension across the pectoralis major and triceps while serratus anterior, front deltoids, and deep abs prevent hip sag.',
  pushup_decline:
    'Elevating the feet shifts bodyweight higher onto the upper torso line, tilting the pressing vector upward to bias the clavicular upper chest and anterior deltoids alongside triceps.',
  pushup_pike:
    'Folding into an inverted V stacks torso weight directly over the shoulders, converting a horizontal push-up into a vertical-plane press dominated by the anterior/medial deltoids and triceps.',
  bench_press:
    'Supine barbell pressing across a retracted shoulder girdle allows maximal horizontal adduction load across the pectoralis major with strong triceps elbow lockout and anterior deltoid assist.',
  cable_fly:
    'Fixed elbow flexion removes triceps assistance so dual cables supply constant horizontal tension across the sternum—isolating pectoralis major fiber shortening from stretch to midline squeeze.',
  overhead_press:
    'Strict vertical barbell path requires strong anterior and lateral deltoid abduction/flexion plus triceps lockout, braced tightly overhead by the core, upper chest, and spinal stabilizers.',
  seated_db_press:
    'Seated support eliminates lower-body momentum while independent dumbbells trace the natural scapular plane, training balanced shoulder deltoid hypertrophy and triceps extension.',
  lateral_raise:
    'Long moment-arm abduction out in the scapular plane places nearly pure tension on the lateral deltoid head, assisted gently by the upper traps and forearm grip without swinging.',
  cable_face_pull:
    'Pulling the rope toward the forehead while externally rotating thumbs backward directly strengthens often-neglected rear deltoids, rhomboids, and mid-traps for shoulder joint health.',
  tricep_dips:
    'Lowering and pressing torso weight behind the support edge maximizes triceps brachii long- and lateral-head elbow extension with secondary anterior deltoid and lower-chest support.',
  cable_pushdown:
    'Pinned upper arms keep shoulder motion locked out so downward cable tension isolates all three heads of the triceps brachii through full elbow extension.',
  bicep_curl:
    'Supinated elbow flexion under steady resistance loads the biceps brachii along both elbow-flexor and forearm-supinator lines of pull while shoulders remain anchored.',
  hammer_curl:
    'A neutral palms-facing grip aligns the brachioradialis forearm flexor alongside the biceps and underlying brachialis for thick upper-arm and grip strength.',
  wrist_curl:
    'Anchoring the forearms over the thighs isolates pure wrist flexion against gravity, targeting the superficial and deep forearm flexor musculature.',
  farmers_walk:
    'Loaded upright gait challenges isometric forearm crush grip, upper trapezius scapular elevation defense, and deep core anti-lateral flexion under moving fatigue.',
  db_row:
    'Hip-hinged elbow drive pulls weight toward the hip pocket, recruiting broad latissimus dorsi sweep and mid-back scapular retractors alongside biceps and forearm grip.',
  barbell_row:
    'Bilateral pronated rowing in a hinged posture trains heavy upper-back thickness across rhomboids, traps, and lats while spinal erectors stabilize the torso against gravity.',
  cable_row:
    'Horizontal cable resistance maintains steady tension from full scapular stretch to rib-brushing retraction—maximizing latissimus dorsi and rhomboid contraction with biceps assist.',
  band_row:
    'Progressive elastic band resistance peaks cleanly at full elbow retraction beside the ribs, reinforcing posture through the lats, rhomboids, and rear deltoids.',
  renegade_row:
    'Rowing a dumbbell from a narrow plank base demands extreme anti-rotation core stiffness paired with unilateral lat, rhomboid, and forearm pulling strength.',
  lat_pulldown:
    'Overhead vertical adduction pulls elbows cleanly down toward the ribs, isolating the latissimus dorsi width with assistance from mid-back retractors, biceps, and forearms.',
  pullup:
    'Lifting full bodyweight vertically to the bar challenges maximal latissimus dorsi adduction and scapular depression alongside heavy biceps, upper-back, and forearm grip effort.',
  hanging_leg_raise:
    'Dead-hang suspension forces the lats and forearms to stabilize overhead while pelvic-tilt flexion fires the rectus abdominis and lower-core musculature.',
  plank_hold:
    'Resisting gravity across a long horizontal lever demands continuous isometric bracing across the rectus abdominis, transverse abdominis, obliques, and glutes.',
  plank_to_pushup:
    'Alternating between forearm and high plank shifts center of mass laterally—requiring relentless anti-rotation core control alongside triceps and shoulder pressing endurance.',
  dead_bug:
    'Extending opposite arm and leg smoothly challenges the deep anterior core to pin the lumbar spine flat against the mat without rib flare or hip shift.',
  bicycle_crunch:
    'Rotating ribcage cleanly toward the opposite knee combines spinal flexion with diagonal torque, strongly activating both the obliques and rectus abdominis.',
  russian_twist:
    'Reclined V-sit balance engages hip flexors and deep abs isometrically while controlled trunk rotation loads the internal and external obliques.',
  mountain_climber:
    'Rapid alternating knee drives inside a rigid plank position pair steady isometric shoulder/core bracing with high-tempo hip flexor and cardiovascular conditioning.',
  high_knees:
    'Fast vertical knee drives combined with crisp arm-pump mechanics raise heart rate rapidly while working calves, quadriceps, hip flexors, and core posture.',
  jumping_jacks:
    'Synchronized overhead shoulder abduction and lateral leg hops elevate aerobic demand while warming up deltoids, calves, hips, and coordinated rhythm.',
  burpee:
    'Chaining a squat, plank lower, and vertical jump cycles nearly every major muscle group—quads, chest, core, shoulders, and calves—in high-output conditioning.',
  cat_cow:
    'Alternating rhythmic spinal flexion and extension hydrates thoracic discs and gently awakens paraspinal extensors, deep abdominals, and scapular glide.',
  childs_pose:
    'Reaching arms long while sinking hips back opens tight latissimus dorsi fascia, decompresses lumbar segments, and releases shoulder tension via diaphragmatic breath.',
  hip_flexor_stretch:
    'Posterior pelvic tuck combined with subtle forward glide lengthens shortened iliopsoas and rectus femoris fibers across the anterior hip capsule.',
  seated_forward_fold:
    'Hinging from a tall seated pelvis gradually lengthens posterior hamstrings, calves, and lower spinal erectors without ballistic bouncing.',
  worlds_greatest_stretch:
    'Deep lunging posture opens hip flexors and hamstrings while overhead rotation mobilizes stiff thoracic spine segments and shoulder capsules simultaneously.',
  superman_hold:
    'Gentle prone lifting strengthens weak posterior-chain spinal erectors, glutes, and mid-back extensors to counteract prolonged seated posture.',
  band_pull_apart:
    'Horizontally stretching an elastic band across the upper sternum creates peak end-range tension right where posture fades—directly targeting rhomboids, mid-traps, and rear delts.',
  leg_press:
    'A fixed seated sled stabilizes the spine completely so high mechanical loads can safely drive deep knee and hip flexion across the quadriceps and glutes.',
};

export function explainMuscleActivation(spec: ExerciseSpec): string {
  const custom = PATTERN_BIOMECHANICS_RATIONALE[spec.animationPattern];
  if (custom) return custom;
  const primary = spec.primaryMuscles.join(', ');
  const secondary = spec.secondaryMuscles.length > 0 ? spec.secondaryMuscles.join(', ') : 'stabilizers';
  return `Targets ${primary} as primary movers along the ${spec.requiredEquipment.toLowerCase()} line of resistance, while ${secondary} assist joint stability and controlled movement alignment.`;
}

export interface LibraryCompletenessReport {
  total: number;
  passed: number;
  failedExercises: { name: string; issues: string[] }[];
}

export function auditExerciseLibraryCompleteness(): LibraryCompletenessReport {
  const failedExercises: { name: string; issues: string[] }[] = [];
  for (const spec of EXERCISE_DATABASE) {
    const issues: string[] = [];
    if (!spec.animationPattern) issues.push('Missing animationPattern');
    if (!spec.equipmentProp) issues.push('Missing equipmentProp');
    if (spec.targetMuscleZones.length === 0) issues.push('No targetMuscleZones highlighted');
    if (spec.primaryMuscles.length === 0) issues.push('No primaryMuscles listed');
    if (spec.movementSequence.length < 2) issues.push('Incomplete movementSequence');
    if (!spec.startingPosture) issues.push('Missing startingPosture');
    if (spec.recommendedViews.length === 0) issues.push('Missing recommendedViews');
    const rationale = explainMuscleActivation(spec);
    if (!rationale || rationale.length < 40) issues.push('Missing muscle activation rationale');
    if (issues.length > 0) {
      failedExercises.push({ name: spec.name, issues });
    }
  }
  return {
    total: EXERCISE_DATABASE.length,
    passed: EXERCISE_DATABASE.length - failedExercises.length,
    failedExercises,
  };
}

export interface FormComparisonSpec {
  correctMovement: string;
  commonMistake: string;
  whyItMatters: string;
  howToFix: string;
  mistakePreviewAvailable: boolean;
}

const MISTAKE_COMPARE_PATTERNS = new Set<AnimationPatternKey>([
  'squat_barbell',
  'squat_goblet',
  'squat_bodyweight',
  'squat_jump',
  'split_squat',
  'lunge_reverse',
  'lunge_walking',
  'rdl_hinge',
  'kb_swing',
  'thruster',
  'glute_bridge',
  'band_glute_bridge',
  'pushup_standard',
  'pushup_decline',
  'pushup_pike',
  'bench_press',
  'overhead_press',
  'seated_db_press',
  'lateral_raise',
  'cable_face_pull',
  'bicep_curl',
  'hammer_curl',
  'db_row',
  'barbell_row',
  'cable_row',
  'band_row',
  'lat_pulldown',
  'pullup',
  'plank_hold',
  'plank_to_pushup',
]);

export function getFormComparisonForExercise(spec: ExerciseSpec): FormComparisonSpec {
  const p = spec.animationPattern;
  const primaryList = spec.primaryMuscles.join(', ');
  const firstMistake = spec.mistakes[0] || 'Rushing the eccentric phase with unstable joint alignment';

  let whyItMatters = `Compensating alignment shifts tension off ${primaryList} onto passive joint structures and reduces control through the working range.`;
  let howToFix = `Slow the tempo to 2–3 seconds on the lowering phase and follow: ${spec.safeRangeOfMotion}`;

  if (p.startsWith('squat') || p.includes('lunge') || p === 'step_up' || p === 'leg_press') {
    whyItMatters = `Inward knee collapse, heel lift, or truncated depth creates uneven stress across the patellar tendon and meniscus while under-loading the ${primaryList.toLowerCase()}.`;
    howToFix = `Screw feet into the floor, align kneecaps over the second and third toes, brace ribs down, and control depth within ${spec.safeRangeOfMotion.toLowerCase()}.`;
  } else if (p === 'rdl_hinge' || p === 'kb_swing') {
    whyItMatters = `Rounding the lumbar spine turns hamstring-glute hip extension into passive spinal flexion under load, elevating lower-back strain.`;
    howToFix = `Lock lats down before initiating the hinge, push hips horizontally backward with soft knees, and stop once hamstring tension peaks.`;
  } else if (p.startsWith('pushup') || p === 'bench_press' || p === 'cable_fly' || p === 'tricep_dips') {
    whyItMatters = `Flaring elbows to 90°, letting hips sag, or bouncing off the bottom compresses the anterior shoulder joint and drops pectoral tension.`;
    howToFix = `Depress shoulder blades slightly back and down, tuck elbows ~35–45° from your torso, keep glutes/core braced, and pause softly at full stretch.`;
  } else if (p === 'overhead_press' || p === 'seated_db_press' || p === 'thruster' || p === 'lateral_raise' || p === 'cable_face_pull') {
    whyItMatters = `Arching the lower back or shrugging upper traps shifts pressing load out of the deltoids and narrows subacromial shoulder clearance.`;
    howToFix = `Squeeze glutes and brace abs before pressing, keep ribs stacked over pelvis, and elevate the load smoothly in the scapular plane.`;
  } else if (p.includes('row') || p === 'lat_pulldown' || p === 'pullup' || p === 'band_pull_apart') {
    whyItMatters = `Using torso heave or shrugging shoulders lets momentum steal stimulus from the lats and mid-back retractors.`;
    howToFix = `Pause briefly at full stretch, lead with the elbows downward/back toward the hip pocket, and keep your neck long away from your ears.`;
  } else if (p === 'bicep_curl' || p === 'hammer_curl' || p === 'wrist_curl' || p === 'cable_pushdown') {
    whyItMatters = `Swinging the upper arm forward or leaning backward shifts tension away from the biceps/triceps into the anterior delts and lower back.`;
    howToFix = `Pin elbows softly beside your ribs, keep shoulders still, and lower the weight for a full 2-second eccentric count.`;
  } else if (p.includes('plank') || p === 'dead_bug' || p === 'bicycle_crunch' || p === 'russian_twist' || p === 'hanging_leg_raise') {
    whyItMatters = `Letting the pelvis drop or ribs flare turns core stabilization into lumbar hyperextension.`;
    howToFix = `Exhale gently to set ribcage-to-pelvis alignment, lightly squeeze glutes, and move limbs only as far as your lower back stays calm.`;
  }

  return {
    correctMovement: `${spec.startingPosture} ${spec.movementSequence[0] ?? ''}`.trim(),
    commonMistake: firstMistake,
    whyItMatters,
    howToFix,
    mistakePreviewAvailable: MISTAKE_COMPARE_PATTERNS.has(p),
  };
}

export type LessonStageId = 'start' | 'movement' | 'finish' | 'mistake';

export interface ExerciseLessonStage {
  id: LessonStageId;
  label: string;
  shortTitle: string;
  phase01: number;
  mistakeMode: boolean;
  instruction: string;
  cueDetail: string;
}

export interface ExerciseLessonProfile {
  shortPurpose: string;
  requiresSupervision: boolean;
  supervisionNote: string | null;
  mobilityModification: string;
  stopPainCue: string;
  stages: ExerciseLessonStage[];
}

const PATTERN_SHORT_PURPOSE: Record<AnimationPatternKey, string> = {
  squat_barbell: 'Builds foundational lower-body strength across quads, glutes, and braced trunk stability.',
  squat_goblet: 'Develops deep squat mechanics, quad strength, and upright thoracic posture.',
  squat_bodyweight: 'Trains pain-free knee and hip flexion for everyday lower-body strength and mobility.',
  squat_jump: 'Builds explosive lower-body power and reactive landing control.',
  split_squat: 'Targets unilateral quad and glute hypertrophy while challenging pelvic stability.',
  lunge_reverse: 'Strengthens quads and glutes with reduced forward knee shear and clean balance control.',
  lunge_walking: 'Develops dynamic single-leg strength, hip stability, and stride deceleration.',
  step_up: 'Builds unilateral leg drive and glute engagement with adjustable step height.',
  rdl_hinge: 'Strengthens the hamstrings, glutes, and posterior chain through controlled hip hinging.',
  kb_swing: 'Trains explosive hip-extension power, glute snap, and anti-extension core bracing.',
  thruster: 'Links lower-body squat drive directly into overhead pressing strength and conditioning.',
  glute_bridge: 'Isolates glute maximus contraction while keeping lower-back shear minimal.',
  band_glute_bridge: 'Activates glute maximus and outer-hip stabilizers together against elastic tension.',
  calf_raise: 'Strengthens the upper calf and ankle stabilizers through full heel rise and slow lowering.',
  calf_raise_seated: 'Isolates the deeper soleus calf muscle and Achilles resilience in seated flexion.',
  pushup_standard: 'Builds horizontal chest, triceps, and anterior shoulder strength with plank core tension.',
  pushup_decline: 'Shifts pressing angle upward to emphasize upper chest and front deltoid strength.',
  pushup_pike: 'Develops vertical-plane shoulder and triceps pressing strength using bodyweight.',
  bench_press: 'Builds primary chest, triceps, and front-shoulder pressing strength on a stable bench.',
  cable_fly: 'Isolates chest horizontal adduction with steady cable tension from stretch to squeeze.',
  overhead_press: 'Develops overhead shoulder strength, triceps lockout, and stacked core stability.',
  seated_db_press: 'Builds balanced shoulder mass and pressing control with reduced lower-back sway.',
  lateral_raise: 'Sculpts side-deltoid width using controlled scapular-plane arm abduction.',
  cable_face_pull: 'Strengthens rear deltoids and upper back for healthier shoulder posture and stability.',
  tricep_dips: 'Targets triceps extension strength and shoulder stability behind the torso.',
  cable_pushdown: 'Isolates all three triceps heads through controlled downward elbow extension.',
  bicep_curl: 'Builds supinated biceps peak strength and elbow-flexion control.',
  hammer_curl: 'Develops biceps thickness alongside forearm brachioradialis and grip strength.',
  wrist_curl: 'Isolates forearm flexor strength and wrist stability with light controlled resistance.',
  farmers_walk: 'Trains total-body posture, shoulder packing, core stiffness, and heavy grip endurance.',
  db_row: 'Strengthens the lats and mid-back muscles while reinforcing a braced hip-hinge spine.',
  barbell_row: 'Builds upper-back thickness, lat power, and posterior-chain isometric endurance.',
  cable_row: 'Develops mid-back retraction and lat width under smooth horizontal cable resistance.',
  band_row: 'Reinforces scapular retraction and posture anywhere using progressive elastic tension.',
  renegade_row: 'Combines unilateral lat rowing with intense anti-rotation plank core stability.',
  lat_pulldown: 'Builds upper-back width and vertical pulling control with adjustable machine load.',
  pullup: 'Develops relative upper-body pulling strength across the lats, mid-back, and arms.',
  hanging_leg_raise: 'Builds lower-abdominal control, hip flexion strength, and overhead grip endurance.',
  plank_hold: 'Trains deep anterior core bracing and neutral spine alignment under gravity.',
  plank_to_pushup: 'Challenges anti-rotation core stability while building shoulder and triceps endurance.',
  dead_bug: 'Teaches ribs-down deep core bracing while arms and legs move independently.',
  bicycle_crunch: 'Targets the obliques and rectus abdominis through controlled rotational flexion.',
  russian_twist: 'Builds rotational oblique control while stabilizing the spine in a reclined sit.',
  mountain_climber: 'Elevates heart rate while pairing rapid knee drive with steady shoulder-plank bracing.',
  high_knees: 'Boosts cardiovascular output, hip-flexor speed, and elastic calf rhythm.',
  jumping_jacks: 'Warms the whole body rhythmically while coordinating shoulder mobility and footwork.',
  burpee: 'Combines squat, plank, and jump mechanics for full-body metabolic conditioning.',
  cat_cow: 'Mobilizes thoracic and lumbar spinal segments gently in sync with deep breathing.',
  childs_pose: 'Releases lat, shoulder, and lower-back tension while encouraging calm diaphragmatic breath.',
  hip_flexor_stretch: 'Lengthens tight front-of-hip tissues to restore upright pelvic and stride mechanics.',
  seated_forward_fold: 'Gently improves posterior hamstring and lower-back flexibility without straining.',
  worlds_greatest_stretch: 'Opens hips, hamstrings, and thoracic spine rotation together in one sequence.',
  superman_hold: 'Strengthens postural back extensors and glutes to support spinal endurance.',
  band_pull_apart: 'Activates rear delts and rhomboids to open the chest and support shoulder health.',
  leg_press: 'Builds high-output quadriceps and glute strength with stable back support.',
};

const SUPERVISED_PATTERNS = new Set<AnimationPatternKey>([
  'squat_barbell',
  'rdl_hinge',
  'kb_swing',
  'thruster',
  'bench_press',
  'overhead_press',
  'barbell_row',
  'pullup',
  'hanging_leg_raise',
  'leg_press',
  'pushup_decline',
  'split_squat',
]);

function getSupervisionRecommendation(spec: ExerciseSpec): {
  requiresSupervision: boolean;
  note: string | null;
} {
  if (!SUPERVISED_PATTERNS.has(spec.animationPattern)) {
    return { requiresSupervision: false, note: null };
  }
  if (spec.equipmentTags.includes('Barbell')) {
    return {
      requiresSupervision: true,
      note: 'Recommended with a qualified coach or spotter and rack safety pins when learning barbell mechanics or lifting heavy loads.',
    };
  }
  if (spec.animationPattern === 'leg_press') {
    return {
      requiresSupervision: true,
      note: 'Set mechanical safety stops before loading and consider coach guidance on pelvic neutral position at the bottom.',
    };
  }
  if (spec.animationPattern === 'pullup' || spec.animationPattern === 'hanging_leg_raise') {
    return {
      requiresSupervision: true,
      note: 'Ensure pull-up bar anchoring is rated for bodyweight; beginners benefit from assisted progression supervision.',
    };
  }
  return {
    requiresSupervision: true,
    note: 'Learn technique with light loads under qualified coaching or mirror feedback before increasing weight or tempo.',
  };
}

function getMobilityModification(spec: ExerciseSpec): string {
  const p = spec.animationPattern;
  if (p.startsWith('squat') || p.includes('lunge') || p === 'step_up' || p === 'leg_press') {
    return 'Shorten squat/lunge depth to a pain-free angle, elevate heels slightly on a thin plate if ankles feel tight, or hold a sturdy support.';
  }
  if (p === 'rdl_hinge' || p === 'kb_swing') {
    return 'Bend knees softly and limit hinge depth to mid-thigh/knee height if hamstrings feel restricted—never force spinal rounding.';
  }
  if (p === 'overhead_press' || p === 'seated_db_press' || p === 'thruster' || p === 'pushup_pike') {
    return 'Press slightly forward in the scapular plane (about 30° ahead of ears) or use lighter neutral-grip dumbbells if overhead shoulder mobility is limited.';
  }
  if (p.startsWith('pushup') || p === 'bench_press' || p === 'tricep_dips' || p === 'cable_fly') {
    return 'Reduce bottom stretch depth just above discomfort, keep elbows tucked near 35–45°, or elevate hands on a sturdy bench for wrist/shoulder relief.';
  }
  if (p.includes('plank') || p === 'mountain_climber' || p === 'burpee' || p === 'renegade_row') {
    return 'Elevate hands on a bench or drop knees gently to a padded mat to keep lower back neutral and wrists comfortable.';
  }
  if (spec.category === 'mobility') {
    return 'Move slowly into mild tension only; place a folded towel under knees or bend knees slightly rather than forcing end-range stretch.';
  }
  return 'Move smoothly within your comfortable, pain-free joint range and reduce load or range anytime form starts to break.';
}

export function getExerciseLessonProfile(spec: ExerciseSpec): ExerciseLessonProfile {
  const comp = getFormComparisonForExercise(spec);
  const supervision = getSupervisionRecommendation(spec);
  const finishPhase =
    spec.category === 'mobility' || spec.animationPattern === 'plank_hold'
      ? 0.52
      : spec.animationPattern === 'overhead_press' ||
        spec.animationPattern === 'seated_db_press' ||
        spec.animationPattern === 'lat_pulldown' ||
        spec.animationPattern === 'pullup' ||
        spec.animationPattern === 'bicep_curl' ||
        spec.animationPattern === 'hammer_curl' ||
        spec.animationPattern === 'lateral_raise' ||
        spec.animationPattern === 'cable_fly' ||
        spec.animationPattern === 'cable_pushdown' ||
        spec.animationPattern === 'cable_face_pull' ||
        spec.animationPattern === 'cable_row' ||
        spec.animationPattern === 'band_row' ||
        spec.animationPattern === 'db_row' ||
        spec.animationPattern === 'barbell_row' ||
        spec.animationPattern === 'glute_bridge' ||
        spec.animationPattern === 'band_glute_bridge' ||
        spec.animationPattern === 'calf_raise' ||
        spec.animationPattern === 'calf_raise_seated' ||
        spec.animationPattern === 'step_up' ||
        spec.animationPattern === 'leg_press' ||
        spec.animationPattern === 'hanging_leg_raise' ||
        spec.animationPattern === 'kb_swing'
      ? 0.52
      : 0.78;

  const execText = spec.movementSequence.slice(0, 2).join(' ');
  const finishText = spec.movementSequence[spec.movementSequence.length - 1] || spec.safeRangeOfMotion;

  return {
    shortPurpose:
      PATTERN_SHORT_PURPOSE[spec.animationPattern] ??
      `Develops controlled strength across ${spec.primaryMuscles.join(' and ').toLowerCase()}.`,
    requiresSupervision: supervision.requiresSupervision,
    supervisionNote: supervision.note,
    mobilityModification: getMobilityModification(spec),
    stopPainCue:
      'Stop immediately if you feel sharp pain, dizziness, tingling, or unusual joint discomfort.',
    stages: [
      {
        id: 'start',
        label: 'START',
        shortTitle: 'Setup & Position',
        phase01: 0.02,
        mistakeMode: false,
        instruction: spec.startingPosture,
        cueDetail: `Breathing prep: ${spec.breathingTechnique}`,
      },
      {
        id: 'movement',
        label: 'MOVEMENT',
        shortTitle: 'Controlled Execution',
        phase01: 0.34,
        mistakeMode: false,
        instruction: execText,
        cueDetail: `Targets: ${spec.primaryMuscles.join(', ')}`,
      },
      {
        id: 'finish',
        label: 'FINISH',
        shortTitle: 'Target End Position',
        phase01: finishPhase,
        mistakeMode: false,
        instruction: finishText,
        cueDetail: `Safe range: ${spec.safeRangeOfMotion}`,
      },
      {
        id: 'mistake',
        label: 'COMMON MISTAKE',
        shortTitle: comp.commonMistake,
        phase01: 0.48,
        mistakeMode: true,
        instruction: `${comp.commonMistake}. ${comp.whyItMatters}`,
        cueDetail: `How to fix: ${comp.howToFix}`,
      },
    ],
  };
}

export interface ExerciseAlignmentCues {
  spineNeutrality: string;
  jointTracking: string;
  breathingTempo: string;
  setupCue: string;
}

export function getExerciseAlignmentCues(
  exerciseName: string,
  category?: string,
): ExerciseAlignmentCues {
  const spec = findExerciseSpec(exerciseName);
  const p = spec?.animationPattern;
  const resolvedCategory = spec?.category ?? category ?? 'strength';

  let spineNeutrality = 'Keep ribs stacked over pelvis and spine neutral throughout';
  let jointTracking = 'Align working joints smoothly along the natural line of pull without lockouts';
  let breathingTempo =
    spec?.breathingTechnique || 'Inhale 2–3s on controlled lowering · Exhale steadily through exertion';
  let setupCue = spec?.startingPosture || 'Brace core lightly, root feet or torso firmly, and move with control.';

  if (
    p === 'squat_barbell' ||
    p === 'squat_goblet' ||
    p === 'squat_bodyweight' ||
    p === 'squat_jump' ||
    p === 'thruster' ||
    p === 'leg_press'
  ) {
    spineNeutrality =
      p === 'leg_press'
        ? 'Keep lower back & tailbone pressed firmly into the backrest pad'
        : 'Ribs stacked over pelvis; neutral chest angle without lower-back tuck';
    jointTracking =
      'Knees track cleanly over 2nd–3rd toes; weight balanced across mid-foot & heel';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Nasal inhale 2–3s descent · Brace & exhale smoothly driving up (3-1-1)';
    }
  } else if (p === 'split_squat' || p === 'lunge_reverse' || p === 'lunge_walking' || p === 'step_up') {
    spineNeutrality = 'Tall torso stacked squarely over hips; avoid leaning or lumbar arch';
    jointTracking = 'Lead knee tracks straight over 2nd–3rd toes; hips stay level without side drop';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Inhale slowly lowering (2–3s) · Exhale driving through full front foot';
    }
  } else if (p === 'rdl_hinge' || p === 'kb_swing') {
    spineNeutrality = 'Lock lats down & brace abs to keep spine rigid from head to tailbone';
    jointTracking = 'Soft 15° knee bend; push hips horizontally back while weights skim thighs';
    if (!spec?.breathingTechnique) {
      breathingTempo =
        p === 'kb_swing'
          ? 'Sharp exhale at hip snap lockout · Inhale on controlled backswing'
          : 'Inhale pushing hips back (3s) · Exhale crisply locking hips upright';
    }
  } else if (p === 'glute_bridge' || p === 'band_glute_bridge' || p === 'calf_raise' || p === 'calf_raise_seated') {
    spineNeutrality =
      p === 'glute_bridge' || p === 'band_glute_bridge'
        ? 'Ribs knitted down at top lockout; avoid arching lower back'
        : 'Tall upright trunk; stacked ears over shoulders and hips';
    jointTracking =
      p === 'glute_bridge' || p === 'band_glute_bridge'
        ? 'Shins vertical at top; knees align straight ahead with gentle outward press'
        : 'Press straight through 1st & 2nd metatarsal balls; ankles track without rolling outward';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Exhale at 1s peak squeeze · Inhale 2–3s controlled return';
    }
  } else if (p?.startsWith('pushup') || p === 'bench_press' || p === 'cable_fly' || p === 'tricep_dips') {
    spineNeutrality =
      p?.startsWith('pushup')
        ? 'Straight line head-to-heel; brace abs & glutes so hips never sag'
        : 'Shoulder blades tucked back & down; light natural arch without rib flare';
    jointTracking = 'Elbows track ~35–45° from torso (never flared 90°); wrists stacked vertically';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Inhale 2–3s lower · Brief pause · Exhale pushing cleanly to top';
    }
  } else if (p === 'overhead_press' || p === 'seated_db_press' || p === 'lateral_raise' || p === 'cable_face_pull') {
    spineNeutrality = 'Glutes & core braced tightly; keep ribs stacked over pelvis (no sway)';
    jointTracking =
      p === 'cable_face_pull'
        ? 'Elbows slightly below shoulders; pull thumbs smoothly back in scapular plane'
        : 'Track elbows ~30° forward in the scapular plane; shoulders down away from ears';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Exhale pressing or raising · Inhale 2–3s controlled return';
    }
  } else if (p?.includes('row') || p === 'lat_pulldown' || p === 'pullup' || p === 'band_pull_apart') {
    spineNeutrality = 'Elongate crown of head; hinge or sit tall with braced neutral spine';
    jointTracking = 'Depress shoulder blades away from ears; drive elbows toward hip pockets';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Exhale driving elbows back (1s squeeze) · Inhale 2–3s full stretch';
    }
  } else if (p === 'bicep_curl' || p === 'hammer_curl' || p === 'wrist_curl' || p === 'cable_pushdown' || p === 'farmers_walk') {
    spineNeutrality = 'Stand or sit tall with stacked ribs and hips; zero torso swing';
    jointTracking = 'Pin elbows softly beside ribs; keep wrists neutral and aligned with forearms';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Exhale on contraction · Slow 2–3s controlled eccentric lowering';
    }
  } else if (p?.includes('plank') || p === 'dead_bug' || p === 'bicycle_crunch' || p === 'russian_twist' || p === 'hanging_leg_raise' || resolvedCategory === 'core') {
    spineNeutrality =
      p === 'dead_bug'
        ? 'Pin lower back gently into mat; keep ribs knitted down throughout'
        : 'Neutral pelvis & elongated neck; prevent lumbar sag or excessive rounding';
    jointTracking = 'Stack wrists/elbows under shoulders; move hips & ribs smoothly without twisting pelvis';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Steady nasal inhale · Slow pursed-lip exhale reinforcing deep core brace';
    }
  } else if (resolvedCategory === 'mobility' || p === 'cat_cow' || p === 'childs_pose' || p === 'hip_flexor_stretch' || p === 'seated_forward_fold' || p === 'worlds_greatest_stretch' || p === 'superman_hold') {
    spineNeutrality = 'Lengthen spine gently on inhale; release tension without forcing end-range';
    jointTracking = 'Stack support knees & wrists comfortably; ease smoothly within pain-free angles';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Slow 4s nasal inhale · 5–6s long relaxing exhale into mild stretch';
    }
  } else if (resolvedCategory === 'cardio' || p === 'mountain_climber' || p === 'high_knees' || p === 'jumping_jacks' || p === 'burpee') {
    spineNeutrality = 'Keep torso braced & tall; land softly without collapsing lumbar arch';
    jointTracking = 'Knees align over mid-foot on soft forefoot landings; keep shoulders relaxed';
    if (!spec?.breathingTechnique) {
      breathingTempo = 'Rhythmic inhale-exhale cadence matching smooth, repeatable stride tempo';
    }
  } else if (resolvedCategory === 'lower_body') {
    spineNeutrality = 'Keep ribs stacked over pelvis and neutral spine throughout';
    jointTracking = 'Knees track cleanly over 2nd–3rd toes with grounded mid-foot pressure';
  } else if (resolvedCategory === 'upper_body') {
    spineNeutrality = 'Brace core lightly with stacked ribs and long neck away from shoulders';
    jointTracking = 'Keep elbows comfortably ~40° and shoulders packed down & back';
  }

  return {
    spineNeutrality,
    jointTracking,
    breathingTempo,
    setupCue,
  };
}




