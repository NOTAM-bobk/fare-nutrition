import type {
  ActivityLevel,
  FoodEntry,
  FoodItem,
  Nutrition,
  NutritionGoals,
  Profile,
  PrimaryGoal,
} from '@/types';
import { EMPTY_NUTRITION } from '@/types';
import { clamp, round1 } from './utils';

export type GoalValues = Pick<
  NutritionGoals,
  | 'calorie_target'
  | 'protein_target'
  | 'carbs_target'
  | 'fat_target'
  | 'fiber_target'
  | 'water_target_ml'
  | 'track_calories'
  | 'track_protein'
  | 'track_carbs'
  | 'track_fat'
  | 'track_fiber'
  | 'track_water'
>;

export const NUTRIENT_KEYS: (keyof Nutrition)[] = [
  'calories',
  'protein',
  'carbohydrates',
  'fat',
  'fiber',
  'sugar',
  'sodium',
  'saturated_fat',
  'unsaturated_fat',
  'cholesterol',
  'potassium',
  'calcium',
  'iron',
  'vitamin_a',
  'vitamin_c',
  'vitamin_d',
  'vitamin_b12',
];

export function scaleNutrition(n: Nutrition, factor: number): Nutrition {
  const out = { ...EMPTY_NUTRITION };
  for (const key of NUTRIENT_KEYS) {
    out[key] = round1(n[key] * factor);
  }
  return out;
}

export function addNutrition(a: Nutrition, b: Nutrition): Nutrition {
  const out = { ...EMPTY_NUTRITION };
  for (const key of NUTRIENT_KEYS) {
    out[key] = round1(a[key] + b[key]);
  }
  return out;
}

export function sumNutrition(list: Partial<Nutrition>[]): Nutrition {
  const out = { ...EMPTY_NUTRITION };
  for (const n of list) {
    for (const key of NUTRIENT_KEYS) {
      const value = Number(n[key] ?? 0);
      if (Number.isFinite(value)) out[key] += value;
    }
  }
  for (const key of NUTRIENT_KEYS) {
    out[key] = round1(out[key]);
  }
  return out;
}

export function entryNutrition(entry: FoodEntry): Nutrition {
  return {
    calories: Number(entry.calories) || 0,
    protein: Number(entry.protein) || 0,
    carbohydrates: Number(entry.carbohydrates) || 0,
    fat: Number(entry.fat) || 0,
    fiber: Number(entry.fiber) || 0,
    sugar: Number(entry.sugar) || 0,
    sodium: Number(entry.sodium) || 0,
    saturated_fat: Number(entry.saturated_fat) || 0,
    unsaturated_fat: Number(entry.unsaturated_fat) || 0,
    cholesterol: Number(entry.cholesterol) || 0,
    potassium: Number(entry.potassium) || 0,
    calcium: Number(entry.calcium) || 0,
    iron: Number(entry.iron) || 0,
    vitamin_a: Number(entry.vitamin_a) || 0,
    vitamin_c: Number(entry.vitamin_c) || 0,
    vitamin_d: Number(entry.vitamin_d) || 0,
    vitamin_b12: Number(entry.vitamin_b12) || 0,
  };
}

export function sumEntries(entries: FoodEntry[]): Nutrition {
  return sumNutrition(entries.map(entryNutrition));
}

export function macroPercentages(n: Nutrition): { protein: number; carbs: number; fat: number } {
  const p = n.protein * 4;
  const c = n.carbohydrates * 4;
  const f = n.fat * 9;
  const total = p + c + f;
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  const protein = Math.round((p / total) * 100);
  const carbs = Math.round((c / total) * 100);
  const fat = Math.max(0, 100 - protein - carbs);
  return { protein, carbs, fat };
}

export function defaultGoalValues(): GoalValues {
  return {
    calorie_target: 2000,
    protein_target: 100,
    carbs_target: 250,
    fat_target: 67,
    fiber_target: 28,
    water_target_ml: 2400,
    track_calories: true,
    track_protein: true,
    track_carbs: true,
    track_fat: true,
    track_fiber: true,
    track_water: true,
  };
}

const activityFactor: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extremely_active: 1.9,
};

const proteinPerKg: Record<PrimaryGoal, number> = {
  healthy_eating: 1.15,
  maintain_weight: 1.25,
  consistency: 1.2,
  athletic_performance: 1.45,
  build_muscle: 1.65,
  energy_recovery: 1.45,
};

/**
 * Gentle starting targets. Fare never applies a calorie deficit and leaves
 * calorie targets off for under-18s. Users can adjust or disable any goal.
 */
export function computeTargets(profile: Partial<Profile> | null | undefined): GoalValues {
  const base = defaultGoalValues();
  if (!profile) return base;

  const age = profile.age ?? null;
  const heightCm = profile.height_cm ?? null;
  const weightKg = profile.weight_kg ?? null;
  const sex = profile.biological_sex ?? null;
  const activity = profile.activity_level ?? 'lightly_active';
  const goal = profile.primary_goal ?? 'healthy_eating';
  const isAdult = age != null && age >= 18;
  const isMinor = age != null && age < 18;

  let calories: number | null = base.calorie_target;
  let protein = base.protein_target;
  let fat = base.fat_target;
  let carbs = base.carbs_target;
  let fiber = base.fiber_target;
  let water = base.water_target_ml;

  if (isAdult && heightCm && weightKg && age) {
    const sexOffset = sex === 'female' ? -161 : sex === 'male' ? 5 : -78;
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
    const tdee = bmr * activityFactor[activity];
    calories = Math.round(clamp(tdee, 1600, 4400) / 25) * 25;
    protein = Math.round(clamp(weightKg * proteinPerKg[goal], 55, 230));
    if (goal === 'build_muscle' || goal === 'athletic_performance' || goal === 'energy_recovery') {
      fat = Math.round((calories * 0.27) / 9);
    } else {
      fat = Math.round((calories * 0.3) / 9);
    }
    const remaining = Math.max(calories - protein * 4 - fat * 9, 600);
    carbs = Math.round(remaining / 4);
    fiber = Math.round(clamp((calories / 1000) * 14, 25, 42));
    water = Math.round(clamp(weightKg * 33, 1800, 4000) / 50) * 50;
  } else {
    // Without body data, use balanced reference values instead of a guess.
    if (goal === 'build_muscle' || goal === 'athletic_performance') {
      calories = 2400;
      protein = 130;
      fat = 75;
      carbs = 310;
      fiber = 32;
    } else if (goal === 'energy_recovery' || goal === 'maintain_weight') {
      calories = 2100;
      protein = 110;
      fat = 70;
      carbs = 260;
      fiber = 29;
    }
    water = weightKg ? Math.round(clamp(weightKg * 33, 1800, 4000) / 50) * 50 : 2400;
  }

  if (isMinor) {
    // No automatic calorie target for teens. Keep a balanced macro starting point.
    return {
      ...base,
      calorie_target: null,
      track_calories: false,
      protein_target: 95,
      carbs_target: 250,
      fat_target: 65,
      fiber_target: 28,
      water_target_ml: water,
    };
  }

  return {
    ...base,
    calorie_target: calories,
    protein_target: protein,
    carbs_target: carbs,
    fat_target: fat,
    fiber_target: fiber,
    water_target_ml: water,
  };
}

export interface DailyInsight {
  title: string;
  body: string;
  tone: 'leaf' | 'warm';
}

function proteinIdea(profile: Profile | null): string {
  const prefs = profile?.dietary_preferences ?? [];
  const allergies = profile?.allergies ?? [];
  const vegan = prefs.includes('vegan');
  const dairyFree = vegan || prefs.includes('dairy_free') || allergies.includes('dairy');
  const options: string[] = [];
  if (!vegan && !allergies.includes('eggs')) options.push('a soft-boiled egg');
  if (!vegan && !dairyFree) options.push('a cup of Greek yogurt');
  if (!allergies.includes('soy')) options.push('a handful of edamame');
  options.push('a bowl of lentils');
  if (!allergies.includes('peanuts') && !allergies.includes('tree_nuts')) options.push('a spoon of almond butter');
  return options.slice(0, 2).join(' or ');
}

export function buildDailyInsight(
  totals: Nutrition,
  goals: NutritionGoals | null,
  waterMl: number,
  mealCount: number,
  profile: Profile | null,
): DailyInsight {
  if (mealCount === 0) {
    return {
      title: 'A fresh plate',
      body: 'Nothing logged yet. Snap your next meal or add it by hand — one meal is enough to start.',
      tone: 'leaf',
    };
  }

  const proteinTarget = goals?.track_protein ? goals.protein_target : 0;
  const fiberTarget = goals?.track_fiber ? goals.fiber_target : 0;
  const waterTarget = goals?.track_water ? goals.water_target_ml : 0;

  if (proteinTarget > 0 && totals.protein < proteinTarget * 0.55) {
    const gap = Math.max(0, Math.round(proteinTarget - totals.protein));
    return {
      title: 'Room for protein',
      body: `You are ${gap} g short of your protein goal. ${proteinIdea(profile)} would help close the gap at your next meal.`,
      tone: 'leaf',
    };
  }

  if (fiberTarget > 0 && totals.fiber < fiberTarget * 0.5) {
    const gap = Math.max(0, Math.round(fiberTarget - totals.fiber));
    return {
      title: 'Bring on the plants',
      body: `Fiber is ${gap} g short today. Berries, beans, or whole grains are easy ways to add a few grams.`,
      tone: 'leaf',
    };
  }

  if (waterTarget > 0 && waterMl < waterTarget * 0.45) {
    return {
      title: 'A sip ahead',
      body: 'Hydration is running a little low. A glass of water now makes the next goal easier.',
      tone: 'warm',
    };
  }

  if (goals?.track_calories && goals.calorie_target && totals.calories > goals.calorie_target * 1.08) {
    return {
      title: 'Still a good day',
      body: 'You have moved past your energy target, and that is okay. Notice how you feel and keep the next choice balanced.',
      tone: 'warm',
    };
  }

  if (goals?.track_calories && goals.calorie_target) {
    const left = Math.max(0, Math.round(goals.calorie_target - totals.calories));
    if (left <= goals.calorie_target * 0.2) {
      return {
        title: 'Nicely balanced',
        body: `You are within ${left} kcal of your target. Keep portions steady and let your hunger guide the rest of the day.`,
        tone: 'leaf',
      };
    }
  }

  return {
    title: 'Steady progress',
    body: 'You are building a clear picture of today. Keep logging and let the trends tell the story — one meal never defines a day.',
    tone: 'leaf',
  };
}

export function remainingLabel(current: number, target: number | null | undefined): string {
  if (!target || target <= 0) return 'No target';
  const diff = target - current;
  if (Math.abs(diff) < 0.5) return 'On target';
  return diff > 0 ? `${Math.round(diff)} left` : `${Math.round(Math.abs(diff))} over`;
}

export function nutrientUnit(key: keyof Nutrition): string {
  switch (key) {
    case 'calories':
      return 'kcal';
    case 'sodium':
    case 'potassium':
    case 'calcium':
    case 'iron':
    case 'cholesterol':
    case 'vitamin_c':
      return 'mg';
    case 'vitamin_a':
    case 'vitamin_d':
    case 'vitamin_b12':
      return 'mcg';
    default:
      return 'g';
  }
}

export function sumItemsNutrition(items: FoodItem[]): Nutrition {
  return sumNutrition(items.map((i) => i.nutrition));
}
