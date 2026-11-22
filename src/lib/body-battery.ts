export type IntensityLevel = 'high' | 'moderate' | 'low';

export interface ReadinessRecommendation {
  level: IntensityLevel;
  title: string;
  detail: string;
  modifications: string[];
}

export function getReadinessRecommendation(
  score: number | null,
  lastDifficultyFeedback: string | null,
): ReadinessRecommendation | null {
  if (score === null) return null;

  const hardLastSession = lastDifficultyFeedback === 'very_hard';
  let level: IntensityLevel = score >= 75 ? 'high' : score >= 50 ? 'moderate' : 'low';
  if (hardLastSession && level === 'high') level = 'moderate';

  if (level === 'high') {
    return {
      level,
      title: 'Train as planned',
      detail: `Your readiness is ${score}%. Your planned workout fits well today.`,
      modifications: ['Follow the planned sets and reps', 'Keep a short warm-up before heavy lifts'],
    };
  }

  if (level === 'moderate') {
    return {
      level,
      title: 'Reduce intensity slightly',
      detail: hardLastSession
        ? `Your readiness is ${score}% and your last session felt very hard. Ease off today.`
        : `Your readiness is ${score}%. A slightly lighter session will help recovery.`,
      modifications: ['Drop one set from each exercise', 'Keep 1-2 reps in reserve', 'Lengthen rest between sets'],
    };
  }

  return {
    level,
    title: 'Choose light movement or recovery',
    detail: `Your readiness is ${score}%. Recovery work will serve you better than a hard session today.`,
    modifications: ['Swap to a mobility or walking session', 'Keep effort easy and stop if pain increases', 'Prioritise sleep and hydration tonight'],
  };
}
