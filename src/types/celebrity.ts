export type CelebrityIndustry = 'Bollywood' | 'Hollywood';

export type CelebrityCategory =
  | 'Strength and muscle building'
  | 'Lean and athletic fitness'
  | 'Yoga and flexibility'
  | 'Fat loss and conditioning'
  | 'Fitness and healthy ageing'
  | 'Sports and functional fitness';

export type CelebrityAgeGroup = '18-35' | '36-45' | '46-55' | '56+';

export type DisclosureFactType =
  | 'Confirmed Public Record'
  | 'Editorial Estimate'
  | 'Not Publicly Disclosed';

export type ConfidenceTier =
  | 'High — Direct Interview / Trainer Book'
  | 'Moderate — Editorial Coverage';

export type CelebrityWorkoutVisualTheme =
  | 'editorial'
  | 'strength'
  | 'boxing'
  | 'yoga'
  | 'longevity'
  | 'conditioning';

export type CelebrityFoodVisualTheme =
  | 'indian_thali'
  | 'indian_breakfast'
  | 'salmon'
  | 'clean_bowl'
  | 'oats_eggs';

export type CelebrityNutritionTag =
  | 'indian'
  | 'high_protein'
  | 'vegetarian'
  | 'fat_loss'
  | 'muscle_building';

export interface CelebritySourceReference {
  publication: string;
  title: string;
  publishedDate: string;
  url: string;
  note: string;
}

export interface CelebrityTrainerInfo {
  primaryTrainer: string;
  disclosureStatus: 'Publicly Disclosed' | 'Self-Directed / Team-Supported';
  trainerNotes: string;
}

export interface CelebrityWeeklyDay {
  dayLabel: string;
  focus: string;
  factType: DisclosureFactType;
}

export interface CelebrityWorkoutRoutine {
  splitStyle: string;
  weeklyFrequency: string;
  sessionLength: string;
  focusAreas: string[];
  weeklyStructureNote: string;
  weeklyStructure: CelebrityWeeklyDay[];
  documentedRoutineNotes: string[];
  exercisePreferences: string[];
  linkedLibraryExercises: string[];
}

export interface CelebrityMealSlotNote {
  text: string;
  factType: DisclosureFactType;
}

export interface CelebrityDietInfo {
  dietaryStyle: string;
  nutritionFocusTag: CelebrityNutritionTag;
  mealPattern: string[];
  meals: {
    breakfast: CelebrityMealSlotNote;
    lunch: CelebrityMealSlotNote;
    dinner: CelebrityMealSlotNote;
    snacks: CelebrityMealSlotNote;
  };
  stapleFoods: string[];
  hydrationAndTiming: string;
}

export interface CelebrityCheatMealInfo {
  cadence: string;
  documentedFavorites: string[];
  mindsetNote: string;
}

export interface CelebrityRecoveryInfo {
  sleepHabit: string;
  recoveryMethods: string[];
  stressAndMindfulness: string;
}

export interface CelebrityProfile {
  id: string;
  name: string;
  birthYear: number;
  age: number;
  ageVerifiedDate: string;
  ageGroup: CelebrityAgeGroup;
  industry: CelebrityIndustry;
  category: CelebrityCategory;
  knownFor: string;
  fitnessPhilosophy: string;
  visualTheme: CelebrityWorkoutVisualTheme;
  foodVisualTheme: CelebrityFoodVisualTheme;
  trainerInfo: CelebrityTrainerInfo;
  workout: CelebrityWorkoutRoutine;
  nutrition: CelebrityDietInfo;
  cheatMeals: CelebrityCheatMealInfo;
  recovery: CelebrityRecoveryInfo;
  confidenceLevel: ConfidenceTier;
  confidenceRationale: string;
  sources: CelebritySourceReference[];
}
