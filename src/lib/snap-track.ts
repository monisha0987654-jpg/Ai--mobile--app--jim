import type { Meal } from '@/types/database';
import type { MealSlot } from '@/lib/food-catalog';

export interface ManualEntryInput {
  name: string;
  servings: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  ingredients: string;
}

export const EMPTY_MANUAL_ENTRY: ManualEntryInput = {
  name: '',
  servings: '1',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  ingredients: '',
};

const MIN_SERVINGS = 0.5;
const MAX_SERVINGS = 4;

function parseLimited(raw: string, max: number, required: boolean): number | null | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed === '') return required ? 'invalid' : 0;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > max) return 'invalid';
  return value;
}

export function parseIngredients(raw: string): string[] {
  return raw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 20);
}

export function buildManualMeal(input: ManualEntryInput, slot: MealSlot): { meal: Meal } | { error: string } {
  const name = input.name.trim();
  if (!name) return { error: 'Enter the name of the food.' };

  const servings = Number(input.servings);
  if (!Number.isFinite(servings) || servings < MIN_SERVINGS || servings > MAX_SERVINGS) {
    return { error: 'Portion must be between 0.5 and 4 servings.' };
  }

  const calories = parseLimited(input.calories, 5000, true);
  const protein = parseLimited(input.protein, 500, true);
  const carbs = parseLimited(input.carbs, 1000, false);
  const fat = parseLimited(input.fat, 500, false);
  if (calories === 'invalid' || calories === null) return { error: 'Enter calories per serving (0 or more).' };
  if (protein === 'invalid' || protein === null) return { error: 'Enter protein per serving (0 or more).' };
  if (carbs === 'invalid' || carbs === null) return { error: 'Carbs must be a number from 0 to 1000 g.' };
  if (fat === 'invalid' || fat === null) return { error: 'Fat must be a number from 0 to 500 g.' };

  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    meal: {
      meal_type: slot,
      name,
      description: 'Logged manually. Values are your estimate.',
      image_query: 'manual',
      serving_size: '1 serving (manual)',
      quantity: servings,
      calories: Math.round(calories * servings),
      protein_g: round1(protein * servings),
      carbs_g: round1(carbs * servings),
      fat_g: round1(fat * servings),
      ingredients: parseIngredients(input.ingredients),
      completed: false,
      nutrition_source: 'manual_entry',
    },
  };
}
