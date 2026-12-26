import type { Meal } from '@/types/database';
import { FOODS, FOOD_BY_ID, FOOD_CATEGORIES, type Food, type MealSlot } from '@/lib/food-catalog';

export const MEAL_CATEGORIES = [
  { key: 'breakfast', label: 'Breakfast', tag: 'ENERGY' },
  { key: 'lunch', label: 'Lunch', tag: 'HIGH PROTEIN' },
  { key: 'snack', label: 'Snack', tag: 'LIGHT' },
  { key: 'dinner', label: 'Dinner', tag: 'RECOVERY' },
] as const satisfies readonly { key: MealSlot; label: string; tag: string }[];

export type UnitSystem = 'metric' | 'imperial';

export interface Macros {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export const MIN_PORTION_SCALE = 0.5;
export const MAX_PORTION_SCALE = 2.5;
export const PORTION_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5] as const;

export function clampPortionScale(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  const clamped = Math.min(MAX_PORTION_SCALE, Math.max(MIN_PORTION_SCALE, quantity));
  return Math.round(clamped * 4) / 4;
}

export function getMealNutritionSource(
  meal: Pick<Meal, 'food_id' | 'nutrition_source' | 'description'>,
): 'verified_catalog' | 'ai_photo_estimate' | 'manual_entry' {
  if (meal.nutrition_source) return meal.nutrition_source;
  if (meal.food_id && FOOD_BY_ID[meal.food_id]) return 'verified_catalog';
  if (meal.description?.toLowerCase().includes('smart plate ai')) return 'ai_photo_estimate';
  return 'manual_entry';
}

const categoryImage = (food: Food) =>
  FOOD_CATEGORIES.find(c => c.key === food.category)?.image_url;

function scaledMacros(food: Food, quantity: number) {
  return {
    calories: Math.round(food.calories * quantity),
    protein_g: Math.round(food.protein_g * quantity * 10) / 10,
    carbs_g: Math.round(food.carbs_g * quantity * 10) / 10,
    fat_g: Math.round(food.fat_g * quantity * 10) / 10,
  };
}

export function foodToMeal(food: Food, slot: MealSlot, quantity = 1): Meal {
  const safeQty = clampPortionScale(quantity);
  return {
    meal_type: slot,
    name: food.name,
    description: food.description,
    image_query: food.category,
    image_url: categoryImage(food),
    serving_size: food.serving_label,
    food_id: food.id,
    quantity: safeQty,
    ...scaledMacros(food, safeQty),
    completed: false,
    nutrition_source: 'verified_catalog',
  };
}

export function rescaleMeal(meal: Meal, quantity: number): Meal {
  const safeQty = clampPortionScale(quantity);
  const food = meal.food_id ? FOOD_BY_ID[meal.food_id] : undefined;
  if (food) {
    return {
      ...meal,
      quantity: safeQty,
      ...scaledMacros(food, safeQty),
      nutrition_source: meal.nutrition_source ?? 'verified_catalog',
    };
  }
  const prevQty = meal.quantity && meal.quantity > 0 ? meal.quantity : 1;
  const ratio = safeQty / prevQty;
  return {
    ...meal,
    quantity: safeQty,
    calories: Math.round(meal.calories * ratio),
    protein_g: Math.round(meal.protein_g * ratio * 10) / 10,
    carbs_g: Math.round((meal.carbs_g ?? 0) * ratio * 10) / 10,
    fat_g: Math.round((meal.fat_g ?? 0) * ratio * 10) / 10,
  };
}

export function sumMacros(meals: Meal[]): Macros {
  return meals.reduce<Macros>(
    (acc, m) => ({
      calories: acc.calories + (m.calories ?? 0),
      protein_g: Math.round((acc.protein_g + (m.protein_g ?? 0)) * 10) / 10,
      carbs_g: Math.round((acc.carbs_g + (m.carbs_g ?? 0)) * 10) / 10,
      fat_g: Math.round((acc.fat_g + (m.fat_g ?? 0)) * 10) / 10,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export function completedMacros(meals: Meal[]): Macros {
  return sumMacros(meals.filter(m => m.completed));
}

export const isEggFood = (food: Food) =>
  food.contains_egg ||
  food.id.includes('egg') ||
  food.name.toLowerCase().includes('egg') ||
  food.name.toLowerCase().includes('frittata') ||
  food.name.toLowerCase().includes('omelette');

export function isIndianFood(food: Food): boolean {
  if (food.category === 'indian_breakfast' || food.category === 'indian_meals') return true;
  const text = `${food.id} ${food.name}`.toLowerCase();
  return /sattu|paneer|dal|rajma|chana|idli|dosa|poha|upma|chilla|tikka|biryani|roti|naan|thali/.test(
    text,
  );
}

const DIET_RULES: Record<string, (food: Food) => boolean> = {
  vegetarian: food => food.vegetarian && !isEggFood(food),
  eggetarian: food => food.vegetarian || isEggFood(food),
  non_vegetarian: () => true,
  vegan: food => food.vegan,
  keto: food => food.carbs_g <= 15,
  high_protein: food => food.protein_g >= 20,
};

function matchesExclusions(food: Food, prefs: string[]): boolean {
  return prefs.every(raw => {
    const p = raw.toLowerCase().trim();
    if (!p) return true;
    if (p.includes('dairy') || p.includes('lactose') || p.includes('milk') || p.includes('casein') || p.includes('whey')) {
      if (food.contains_dairy) return false;
    }
    if (p.includes('gluten') || p.includes('wheat') || p.includes('celiac')) {
      if (food.contains_gluten) return false;
    }
    if (p.includes('peanut') || p.includes('groundnut')) {
      if (food.contains_peanuts) return false;
    }
    if (
      p.includes('tree nut') ||
      p.includes('almond') ||
      p.includes('walnut') ||
      p.includes('cashew') ||
      p.includes('pistachio') ||
      p.includes('nut-free') ||
      p.includes('no nut') ||
      /\bnuts?\b/.test(p)
    ) {
      if (food.contains_nuts) return false;
    }
    if (/\beggs?\b/.test(p) || p.includes('egg-free') || p.includes('egg ')) {
      if (food.contains_egg) return false;
    }
    if (p.includes('soy') || p.includes('tofu') || p.includes('edamame')) {
      if (food.contains_soy) return false;
    }
    if (p.includes('seafood')) {
      if (food.contains_fish || food.contains_shellfish) return false;
    }
    if (p.includes('fish') || p.includes('salmon') || p.includes('tuna')) {
      if (food.contains_fish) return false;
    }
    if (p.includes('shellfish') || p.includes('shrimp') || p.includes('prawn') || p.includes('crab')) {
      if (food.contains_shellfish) return false;
    }
    if (p.includes('sesame') || p.includes('tahini')) {
      if (food.contains_sesame) return false;
    }
    return true;
  });
}

export function isFoodAllowed(
  food: Food,
  dietaryPreference: string,
  foodPreferences: string[] = [],
): boolean {
  const rule = DIET_RULES[dietaryPreference];
  if (rule && !rule(food)) return false;
  return matchesExclusions(food, foodPreferences);
}

export function foodsForSlot(
  slot: MealSlot,
  dietaryPreference: string,
  foodPreferences: string[] = [],
  search = '',
  categoryKey: string | null = null,
): Food[] {
  const term = search.trim().toLowerCase();
  const proteinDensity = (f: Food) => (f.calories > 0 ? f.protein_g / f.calories : 0);
  return FOODS.filter(
    f =>
      f.slots.includes(slot) &&
      isFoodAllowed(f, dietaryPreference, foodPreferences) &&
      (!categoryKey || f.category === categoryKey) &&
      (!term || f.name.toLowerCase().includes(term) || f.description.toLowerCase().includes(term)),
  ).sort((a, b) => proteinDensity(b) - proteinDensity(a));
}
