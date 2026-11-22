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

const categoryImage = (food: Food) =>
  FOOD_CATEGORIES.find(c => c.key === food.category)?.image_url;

export function foodToMeal(food: Food, slot: MealSlot, quantity = 1): Meal {
  return {
    meal_type: slot,
    name: food.name,
    description: food.description,
    image_query: food.category,
    image_url: categoryImage(food),
    serving_size: food.serving_label,
    food_id: food.id,
    quantity,
    ...scaledMacros(food, quantity),
    completed: false,
  };
}

function scaledMacros(food: Food, quantity: number) {
  return {
    calories: Math.round(food.calories * quantity),
    protein_g: Math.round(food.protein_g * quantity * 10) / 10,
    carbs_g: Math.round(food.carbs_g * quantity * 10) / 10,
    fat_g: Math.round(food.fat_g * quantity * 10) / 10,
  };
}

export function rescaleMeal(meal: Meal, quantity: number): Meal {
  const food = meal.food_id ? FOOD_BY_ID[meal.food_id] : undefined;
  if (food) return { ...meal, quantity, ...scaledMacros(food, quantity) };
  const ratio = quantity / (meal.quantity ?? 1);
  return {
    ...meal,
    quantity,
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
      protein_g: acc.protein_g + (m.protein_g ?? 0),
      carbs_g: acc.carbs_g + (m.carbs_g ?? 0),
      fat_g: acc.fat_g + (m.fat_g ?? 0),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export function completedMacros(meals: Meal[]): Macros {
  return sumMacros(meals.filter(m => m.completed));
}

export function formatWeight(grams: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(grams / 28.3495).toFixed(1)} oz`;
  return `${Math.round(grams)} g`;
}

export function formatVolume(ml: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(ml / 29.5735).toFixed(0)} fl oz`;
  return `${ml} ml`;
}

const isEggFood = (food: Food) =>
  food.id.includes('egg') ||
  food.name.toLowerCase().includes('egg') ||
  food.name.toLowerCase().includes('frittata') ||
  food.name.toLowerCase().includes('omelette');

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
    const p = raw.toLowerCase();
    if (!p.includes('no ') && !p.includes('free') && !p.includes('allerg')) return true;
    if (p.includes('dairy')) return !food.contains_dairy;
    if (p.includes('gluten')) return !food.contains_gluten;
    if (p.includes('nut')) return !food.contains_nuts;
    return true;
  });
}

export function isFoodAllowed(food: Food, dietaryPreference: string, foodPreferences: string[] = []): boolean {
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
  return FOODS.filter(f =>
    f.slots.includes(slot) &&
    isFoodAllowed(f, dietaryPreference, foodPreferences) &&
    (!categoryKey || f.category === categoryKey) &&
    (!term || f.name.toLowerCase().includes(term) || f.description.toLowerCase().includes(term))
  ).sort((a, b) => proteinDensity(b) - proteinDensity(a));
}

export function getMealsForDay(dietaryPreference: string, foodPreferences: string[] = [], dayIndex = 0): Meal[] {
  return MEAL_CATEGORIES.map(({ key }) => {
    const options = foodsForSlot(key, dietaryPreference, foodPreferences);
    const pool = options.length ? options : FOODS.filter(f => f.slots.includes(key));
    return foodToMeal(pool[dayIndex % pool.length], key);
  });
}

export function computeProteinTarget(weightKg: number, goal: string): number {
  const base = goal === 'muscle_gain' || goal === 'strength' ? 2.0 : goal === 'fat_loss' ? 1.6 : 1.4;
  return Math.round(weightKg * base);
}

export function computeWaterTarget(weightKg: number): number {
  return Math.round(weightKg * 35);
}

export function computeCalorieTarget(weightKg: number, heightCm: number, age: number, sex: string, goal: string, activity: string): number {
  let bmr: number;
  if (sex === 'male') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  }
  const activityMultiplier: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  const tdee = bmr * (activityMultiplier[activity] ?? 1.55);
  let target = tdee;
  if (goal === 'fat_loss') target -= 400;
  if (goal === 'muscle_gain' || goal === 'strength') target += 300;
  return Math.round(target);
}
