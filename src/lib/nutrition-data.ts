import type { Meal } from '@/types/database';
import {
  completedMacros,
  foodToMeal,
  foodsForSlot,
  getMealNutritionSource,
  isEggFood,
  isFoodAllowed,
  isIndianFood,
  MAX_PORTION_SCALE,
  MEAL_CATEGORIES,
  MIN_PORTION_SCALE,
  PORTION_STEPS,
  rescaleMeal,
  sumMacros,
  clampPortionScale,
  type Macros,
  type UnitSystem,
} from '@/lib/nutrition-core';
import type { DailyMealPlanOptions } from '@/lib/meal-planner';
import { planMealsForDay } from '@/lib/meal-planner';
import {
  computeEerAndCalorieTargetRange,
  computeHydrationRange,
  computeProteinTargetRange,
  DEFAULT_AGE,
  DEFAULT_HEIGHT_CM,
} from '@/lib/nutrition-targets';

export {
  clampPortionScale,
  completedMacros,
  foodToMeal,
  foodsForSlot,
  getMealNutritionSource,
  isEggFood,
  isFoodAllowed,
  isIndianFood,
  MAX_PORTION_SCALE,
  MEAL_CATEGORIES,
  MIN_PORTION_SCALE,
  PORTION_STEPS,
  rescaleMeal,
  sumMacros,
  type Macros,
  type UnitSystem,
};

export function formatWeight(grams: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(grams / 28.3495).toFixed(1)} oz`;
  return `${Math.round(grams)} g`;
}

export function formatVolume(ml: number, system: UnitSystem): string {
  if (system === 'imperial') return `${(ml / 29.5735).toFixed(0)} fl oz`;
  return `${ml} ml`;
}

export function getMealsForDay(options: DailyMealPlanOptions): Meal[];
export function getMealsForDay(
  dietaryPreference: string,
  foodPreferences?: string[],
  dayIndex?: number,
  goal?: string,
  caloriesTarget?: number,
  proteinTargetG?: number,
  recentFoodIds?: string[],
  dailyCarbLimitG?: number | null,
): Meal[];
export function getMealsForDay(
  dietaryPreferenceOrOptions: string | DailyMealPlanOptions,
  foodPreferences: string[] = [],
  dayIndex = 0,
  goal?: string,
  caloriesTarget?: number,
  proteinTargetG?: number,
  recentFoodIds?: string[],
  dailyCarbLimitG?: number | null,
): Meal[] {
  if (typeof dietaryPreferenceOrOptions === 'object') {
    return planMealsForDay(dietaryPreferenceOrOptions).meals;
  }
  return planMealsForDay({
    dietaryPreference: dietaryPreferenceOrOptions,
    foodPreferences,
    dayIndex,
    goal,
    caloriesTarget,
    proteinTargetG,
    recentFoodIds,
    dailyCarbLimitG,
  }).meals;
}

export interface TargetSafetyOptions {
  blocksCalorieDeficit?: boolean;
  blocksHighProteinPrescription?: boolean;
  hasRenalRestriction?: boolean;
}

export function computeProteinTarget(
  weightKg: number,
  goal: string,
  age = DEFAULT_AGE,
  heightCm = DEFAULT_HEIGHT_CM,
  options?: TargetSafetyOptions,
): number {
  return computeProteinTargetRange(
    weightKg,
    heightCm,
    age,
    goal,
    Boolean(options?.hasRenalRestriction),
    { blocksHighProteinPrescription: options?.blocksHighProteinPrescription },
  ).midpoint;
}

export function computeWaterTarget(weightKg: number, trainingDaysPerWeek = 4): number {
  return computeHydrationRange(weightKg, trainingDaysPerWeek).midpoint;
}

export function computeCalorieTarget(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: string,
  goal: string,
  activity: string,
  options?: TargetSafetyOptions,
): number {
  return computeEerAndCalorieTargetRange({
    weightKg,
    heightCm,
    age,
    sex,
    goal,
    activity,
    blocksCalorieDeficit: Boolean(options?.blocksCalorieDeficit),
  }).calorieTargetRange.midpoint;
}
