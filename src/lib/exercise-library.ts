import { EXERCISE_BY_NAME, EXISTING_EXERCISE_VIDEOS } from '@/lib/exercise-database';

export interface ExerciseVideo {
  videoUrl: string | null;
  thumbnailUrl: string | null;
  videoSource: string | null;
  attribution: string | null;
}

export interface ExerciseGuide extends ExerciseVideo {
  mistakes: string[];
  safety: string;
  beginnerModification: string | null;
  equipmentFreeAlternative: string | null;
}

const DEFAULT_GUIDE: ExerciseGuide = {
  videoUrl: null,
  thumbnailUrl: null,
  videoSource: null,
  attribution: null,
  mistakes: ['Rushing the movement', 'Holding your breath'],
  safety: 'Stop if you feel sharp pain, dizziness or unusual breathlessness.',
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
  const spec = EXERCISE_BY_NAME[name];
  if (!spec) {
    return { ...DEFAULT_GUIDE, ...(EXISTING_EXERCISE_VIDEOS[name] ?? {}) };
  }
  return {
    ...spec.existingVideo,
    mistakes: spec.mistakes,
    safety: spec.safety,
    beginnerModification: spec.beginnerModification,
    equipmentFreeAlternative: spec.equipmentFreeAlternative,
  };
}
