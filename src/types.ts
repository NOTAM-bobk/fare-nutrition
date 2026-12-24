export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Units = 'imperial' | 'metric';
export type BiologicalSex = 'female' | 'male' | 'other' | 'prefer_not_to_say';
export type ActivityLevel = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extremely_active';
export type PrimaryGoal =
  | 'healthy_eating'
  | 'maintain_weight'
  | 'consistency'
  | 'athletic_performance'
  | 'build_muscle'
  | 'energy_recovery';
export type EntrySource = 'manual' | 'scan' | 'saved' | 'assistant';
export type AppMode = 'cloud' | 'demo';

export interface Profile {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  biological_sex: BiologicalSex | null;
  activity_level: ActivityLevel | null;
  primary_goal: PrimaryGoal | null;
  dietary_preferences: string[];
  allergies: string[];
  other_dietary: string;
  other_allergies: string;
  units: Units;
  timezone: string;
  theme: 'light' | 'dark' | 'system';
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface NutritionGoals {
  user_id: string;
  calorie_target: number | null;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  fiber_target: number;
  water_target_ml: number;
  track_calories: boolean;
  track_protein: boolean;
  track_carbs: boolean;
  track_fat: boolean;
  track_fiber: boolean;
  track_water: boolean;
  created_at: string;
  updated_at: string;
}

export interface Nutrition {
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  saturated_fat: number;
  unsaturated_fat: number;
  cholesterol: number;
  potassium: number;
  calcium: number;
  iron: number;
  vitamin_a: number;
  vitamin_c: number;
  vitamin_d: number;
  vitamin_b12: number;
}

export interface FoodItem {
  id: string;
  name: string;
  grams: number;
  confidence: number | null;
  nutrition: Nutrition;
  is_estimated?: boolean;
}

export interface FoodEntry {
  id: string;
  user_id?: string;
  food_name: string;
  meal_type: MealType;
  image_url: string | null;
  image_display_url?: string | null;
  serving_size: number;
  serving_unit: string;
  quantity: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  saturated_fat: number;
  unsaturated_fat: number;
  cholesterol: number;
  potassium: number;
  calcium: number;
  iron: number;
  vitamin_a: number;
  vitamin_c: number;
  vitamin_d: number;
  vitamin_b12: number;
  source: EntrySource;
  confidence: number | null;
  ai_estimated: boolean;
  notes: string | null;
  consumed_at: string;
  created_at: string;
  ingredients: FoodItem[];
}

export interface WaterEntry {
  id: string;
  amount_ml: number;
  consumed_at: string;
  created_at: string;
}

export interface SavedFood {
  id: string;
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  serving_grams: number | null;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  is_favorite: boolean;
  created_at: string;
}

export interface SavedMeal {
  id: string;
  name: string;
  description: string | null;
  items: FoodItem[];
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface AnalysisResult {
  items: FoodItem[];
  meal_name: string;
  confidence: number;
  source: 'ai' | 'builtin';
  notes?: string;
}

export interface NewEntryInput {
  food_name: string;
  meal_type: MealType;
  image_url?: string | null;
  image_data_url?: string | null;
  serving_size: number;
  serving_unit: string;
  quantity: number;
  nutrients: Nutrition;
  source: EntrySource;
  confidence?: number | null;
  ai_estimated?: boolean;
  notes?: string | null;
  consumed_at: string;
  ingredients?: FoodItem[];
}

export interface OnboardingInput {
  profile: Partial<Profile>;
  goals: Partial<NutritionGoals>;
}

export const EMPTY_NUTRITION: Nutrition = {
  calories: 0,
  protein: 0,
  carbohydrates: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  sodium: 0,
  saturated_fat: 0,
  unsaturated_fat: 0,
  cholesterol: 0,
  potassium: 0,
  calcium: 0,
  iron: 0,
  vitamin_a: 0,
  vitamin_c: 0,
  vitamin_d: 0,
  vitamin_b12: 0,
};

export type NutritionKey = keyof Nutrition;
