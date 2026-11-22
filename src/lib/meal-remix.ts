import { FOODS, type Food, type MealSlot } from '@/lib/food-catalog';
import { isFoodAllowed } from '@/lib/nutrition-data';

export type RemixGoal = 'lower_calorie' | 'high_protein' | 'vegetarian' | 'similar';

export const REMIX_GOALS: { key: RemixGoal; label: string; hint: string }[] = [
  { key: 'high_protein', label: 'More protein', hint: 'Higher protein per serving' },
  { key: 'lower_calorie', label: 'Lower calorie', hint: 'Fewer calories per serving' },
  { key: 'vegetarian', label: 'Vegetarian', hint: 'Vegetarian options for this slot' },
  { key: 'similar', label: 'Similar dish', hint: 'Same food category' },
];

const MAX_OPTIONS = 12;

function distance(a: Food, b: Food): number {
  return Math.abs(a.calories - b.calories) / 100 + Math.abs(a.protein_g - b.protein_g) / 10 + Math.abs(a.carbs_g - b.carbs_g) / 20 + Math.abs(a.fat_g - b.fat_g) / 10;
}

export function getRemixOptions(
  source: Food,
  slot: MealSlot,
  goal: RemixGoal,
  dietaryPreference: string,
  foodPreferences: string[] = [],
): Food[] {
  const candidates = FOODS.filter(f =>
    f.id !== source.id &&
    f.slots.includes(slot) &&
    isFoodAllowed(f, dietaryPreference, foodPreferences),
  );

  switch (goal) {
    case 'high_protein':
      return candidates.filter(f => f.protein_g > source.protein_g).sort((a, b) => b.protein_g - a.protein_g).slice(0, MAX_OPTIONS);
    case 'lower_calorie':
      return candidates.filter(f => f.calories < source.calories).sort((a, b) => a.calories - b.calories).slice(0, MAX_OPTIONS);
    case 'vegetarian':
      return candidates.filter(f => f.vegetarian).sort((a, b) => b.protein_g - a.protein_g).slice(0, MAX_OPTIONS);
    case 'similar':
      return candidates
        .filter(f => f.category === source.category)
        .sort((a, b) => distance(source, a) - distance(source, b))
        .slice(0, MAX_OPTIONS);
  }
}

export interface MacroDelta {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export function macroDelta(current: Food, alternative: Food): MacroDelta {
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    calories: Math.round(alternative.calories - current.calories),
    protein_g: round(alternative.protein_g - current.protein_g),
    carbs_g: round(alternative.carbs_g - current.carbs_g),
    fat_g: round(alternative.fat_g - current.fat_g),
  };
}
