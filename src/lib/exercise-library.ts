import { EXISTING_EXERCISE_VIDEOS, findExerciseSpec } from '@/lib/exercise-database';

export type InstructorCameraAngle =
  | 'Front View'
  | 'Side View'
  | '3/4 Studio View'
  | 'Rear View';

export type ClipQcStatus = 'verified' | 'needs_review' | 'rejected';

export interface InstructorVideoClip {
  id: string;
  gender: 'male' | 'female';
  instructorName: string;
  angleLabel?: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  cameraAngle: InstructorCameraAngle;
  durationSec: number;
  resolution: string;
  attribution: string;
  exactEquipmentMatch: boolean;
  fullBodyVisible: boolean;
  qcStatus: ClipQcStatus;
  qcNotes: string;
}

export interface ExerciseVideo {
  videoUrl: string | null;
  thumbnailUrl: string | null;
  videoSource: string | null;
  attribution: string | null;
  videoMatchNote?: string | null;
  instructorVideos?: InstructorVideoClip[];
  excludedVideoNote?: string | null;
}

export interface ExerciseGuide extends ExerciseVideo {
  mistakes: string[];
  safety: string;
  breathingTechnique: string;
  safeRangeOfMotion: string;
  restPeriod: string;
  beginnerModification: string | null;
  equipmentFreeAlternative: string | null;
}

const DEFAULT_GUIDE: ExerciseGuide = {
  videoUrl: null,
  thumbnailUrl: null,
  videoSource: null,
  attribution: null,
  videoMatchNote: null,
  instructorVideos: [],
  excludedVideoNote: null,
  mistakes: ['Rushing the movement', 'Holding your breath'],
  safety: 'Stop if you feel sharp pain, dizziness or unusual breathlessness.',
  breathingTechnique: 'Breathe steadily throughout every repetition; exhale on the main effort.',
  safeRangeOfMotion: 'Move within a pain-free controlled joint range without momentum.',
  restPeriod: '60 sec',
  beginnerModification: 'Reduce the range of motion or the load.',
  equipmentFreeAlternative: null,
};

export const BREATHING_BY_CATEGORY: Record<string, string> = {
  lower_body: 'Inhale as you lower, exhale as you push back up.',
  upper_body: 'Exhale on the effort (push or pull), inhale on the return.',
  core: 'Exhale as you contract your core; breathe steadily through holds.',
  mobility: 'Breathe slowly and deeply; exhale to ease into each stretch.',
  cardio: 'Keep breathing rhythmic; never hold your breath.',
};

export function getExerciseGuide(name: string): ExerciseGuide {
  const spec = findExerciseSpec(name);
  if (!spec) {
    return { ...DEFAULT_GUIDE, ...(EXISTING_EXERCISE_VIDEOS[name] ?? {}) };
  }
  return {
    ...spec.existingVideo,
    mistakes: spec.mistakes,
    safety: spec.safety,
    breathingTechnique: spec.breathingTechnique,
    safeRangeOfMotion: spec.safeRangeOfMotion,
    restPeriod: spec.restPeriod,
    beginnerModification: spec.beginnerModification,
    equipmentFreeAlternative: spec.equipmentFreeAlternative,
  };
}
