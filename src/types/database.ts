export type Sex = 'male' | 'female' | 'other';
export type Goal =
  | 'fat_loss'
  | 'muscle_gain'
  | 'strength'
  | 'glute_leg_development'
  | 'athletic_performance'
  | 'general_fitness'
  | 'healthy_ageing'
  | 'body_recomposition';
export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';
export type TrainingLocation = 'gym' | 'home';
export type DailyActivity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type DietaryPreference =
  | 'balanced'
  | 'vegetarian'
  | 'non_vegetarian'
  | 'eggetarian'
  | 'vegan'
  | 'keto'
  | 'high_protein';

export interface DailyUsage {
  date: string;
  coach_messages_sent: number;
}

export interface Profile {
  id: string;
  name: string | null;
  age: number | null;
  sex: string;
  height_cm: number | null;
  weight_kg: number | null;
  goal: string;
  fitness_level: string;
  training_days_per_week: number;
  workout_duration_min: number;
  training_location: string;
  available_equipment: string[];
  daily_activity: string;
  sleep_duration: string;
  dietary_preference: string;
  food_preferences: string[];
  keto_carb_limit_g?: number | null;
  onboarding_completed: boolean;
  is_pro: boolean;
  pro_test_mode?: boolean;
  subscription_sku?: string | null;
  terms_accepted_version?: string | null;
  terms_accepted_at?: string | null;
  privacy_accepted_version?: string | null;
  checkout_terms_accepted_version?: string | null;
  checkout_terms_accepted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  category?: string;
  muscle_groups?: string[];
  equipment?: string;
  difficulty?: string;
  instructions?: string[];
}

export interface Workout {
  id: string;
  name: string;
  type: string;
  description: string | null;
  duration_min: number;
  difficulty: string;
  equipment: string[];
  location: string;
  goal_category: string;
  exercises: Exercise[];
  is_rescue: boolean;
  rescue_duration_min: number | null;
  created_at: string;
  is_recovery_adapted?: boolean;
  recovery_adaptation_note?: string;
}

export interface WorkoutLog {
  id: string;
  user_id: string;
  workout_id: string | null;
  workout_name: string | null;
  completed_exercises: any[];
  duration_min: number | null;
  difficulty: string | null;
  difficulty_feedback: string | null;
  completion_pct: number | null;
  notes: string | null;
  completed_at: string;
  created_at: string;
}

export interface RecoveryCheckin {
  id: string;
  user_id: string;
  energy: number;
  sleep_quality: number;
  sleep_hours?: number | null;
  soreness: number;
  stress: number;
  recovery_score: number;
  notes: string | null;
  checkin_date: string;
  created_at: string;
}

export interface Meal {
  meal_type: string;
  name: string;
  description: string;
  protein_g: number;
  calories: number;
  image_query: string;
  image_url?: string;
  ingredients?: string[];
  serving_size?: string;
  completed?: boolean;
  food_id?: string;
  quantity?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
  nutrition_source?: 'verified_catalog' | 'ai_photo_estimate' | 'manual_entry';
}

export interface NutritionLog {
  id: string;
  user_id: string;
  log_date: string;
  meals: Meal[];
  protein_target_g: number;
  protein_consumed_g: number;
  water_target_ml: number;
  water_consumed_ml: number;
  calories_target: number;
  calories_consumed: number;
  created_at: string;
  updated_at: string;
}

export interface CoachMemory {
  id: string;
  user_id: string;
  memory_type: string;
  memory_key: string;
  memory_value: any;
  created_at: string;
  updated_at: string;
}

export interface ProgressEntry {
  id: string;
  user_id: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  notes: string | null;
  entry_date: string;
  created_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan: string;
  status: string;
  started_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}
