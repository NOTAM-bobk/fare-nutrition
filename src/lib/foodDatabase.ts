import type { FoodItem, Nutrition, SavedFood } from '@/types';
import { EMPTY_NUTRITION } from '@/types';
import { round, round1, uid } from './utils';
import { scaleNutrition, sumNutrition } from './nutrition';

export type DietTag = 'vegetarian' | 'vegan' | 'pescatarian' | 'gluten_free' | 'dairy_free';
export type AllergenTag = 'peanuts' | 'tree_nuts' | 'dairy' | 'eggs' | 'soy' | 'shellfish' | 'wheat' | 'fish' | 'sesame';

export interface FoodSeed {
  id: string;
  name: string;
  brand?: string;
  category: string;
  aliases: string[];
  serving_label: string;
  serving_grams: number;
  per100: Nutrition;
  diet: DietTag[];
  allergens: AllergenTag[];
  image?: string;
  keywords?: string[];
}

export interface FoodOption {
  id: string;
  name: string;
  brand?: string | null;
  category: string;
  serving_label: string;
  serving_grams: number;
  per100: Nutrition;
  diet: DietTag[];
  allergens: AllergenTag[];
  source: 'library' | 'saved';
  savedId?: string;
  image?: string;
  isFavorite?: boolean;
}

function n(
  calories: number,
  protein: number,
  carbohydrates: number,
  fat: number,
  fiber = 0,
  sugar = 0,
  sodium = 0,
  extra: Partial<Nutrition> = {},
): Nutrition {
  return {
    ...EMPTY_NUTRITION,
    calories,
    protein,
    carbohydrates,
    fat,
    fiber,
    sugar,
    sodium,
    ...extra,
  };
}

export const FOOD_CATEGORIES = [
  'All',
  'Meals',
  'Protein',
  'Grains',
  'Vegetables',
  'Fruit',
  'Fats & seeds',
  'Dairy',
  'Drinks',
  'Treats',
] as const;

export const FOOD_DATABASE: FoodSeed[] = [
  // ---------------------------------------------------------------- Proteins
  {
    id: 'chicken-breast',
    name: 'Grilled chicken breast',
    category: 'Protein',
    aliases: ['chicken', 'chicken breast', 'grilled chicken', 'roast chicken'],
    serving_label: '1 grilled breast',
    serving_grams: 150,
    per100: n(165, 31, 0, 3.6, 0, 0, 74, {
      potassium: 256,
      calcium: 15,
      iron: 1,
      vitamin_b12: 0.3,
      cholesterol: 85,
      saturated_fat: 1,
      unsaturated_fat: 2.1,
    }),
    diet: ['gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'salmon',
    name: 'Grilled salmon',
    category: 'Protein',
    aliases: ['salmon', 'salmon fillet', 'grilled salmon', 'miso salmon'],
    serving_label: '1 fillet',
    serving_grams: 140,
    per100: n(208, 20, 0, 13, 0, 0, 59, {
      potassium: 363,
      calcium: 9,
      iron: 0.3,
      vitamin_d: 11,
      vitamin_b12: 3.2,
      cholesterol: 55,
      saturated_fat: 3.1,
      unsaturated_fat: 7.9,
    }),
    diet: ['pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['fish'],
  },
  {
    id: 'egg',
    name: 'Egg',
    category: 'Protein',
    aliases: [
      'egg',
      'eggs',
      'boiled egg',
      'boiled eggs',
      'soft boiled egg',
      'soft boiled eggs',
      'hard boiled egg',
      'hard boiled eggs',
      'fried egg',
      'fried eggs',
      'scrambled egg',
      'scrambled eggs',
      'poached egg',
      'poached eggs',
    ],
    serving_label: '1 large egg',
    serving_grams: 50,
    per100: n(155, 12.6, 1.1, 10.6, 0, 1.1, 124, {
      cholesterol: 373,
      vitamin_d: 2,
      vitamin_b12: 0.9,
      calcium: 50,
      iron: 1.8,
      potassium: 126,
      saturated_fat: 3.3,
      unsaturated_fat: 6.3,
    }),
    diet: ['vegetarian', 'gluten_free', 'dairy_free'],
    allergens: ['eggs'],
  },
  {
    id: 'tofu',
    name: 'Firm tofu',
    category: 'Protein',
    aliases: ['tofu', 'firm tofu', 'baked tofu', 'crispy tofu'],
    serving_label: '½ block',
    serving_grams: 120,
    per100: n(144, 15.8, 2.8, 8.7, 2.3, 0.6, 14, {
      calcium: 350,
      iron: 2.7,
      potassium: 237,
      saturated_fat: 1.3,
      unsaturated_fat: 6.9,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['soy'],
  },
  {
    id: 'greek-yogurt',
    name: 'Plain Greek yogurt',
    category: 'Dairy',
    aliases: ['greek yogurt', 'yogurt', 'yoghurt', 'plain yogurt'],
    serving_label: '1 cup (170 g)',
    serving_grams: 170,
    per100: n(73, 9, 3.9, 2, 0, 3.2, 36, {
      calcium: 110,
      potassium: 141,
      vitamin_b12: 0.5,
      saturated_fat: 1.2,
      unsaturated_fat: 0.6,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'cottage-cheese',
    name: 'Cottage cheese',
    category: 'Dairy',
    aliases: ['cottage cheese'],
    serving_label: '½ cup',
    serving_grams: 120,
    per100: n(98, 11.1, 3.4, 4.3, 0, 2.7, 364, {
      calcium: 83,
      potassium: 104,
      vitamin_b12: 0.4,
      saturated_fat: 1.7,
      unsaturated_fat: 1.2,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'canned-tuna',
    name: 'Tuna in water',
    category: 'Protein',
    aliases: ['tuna', 'canned tuna', 'tuna salad'],
    serving_label: '1 can',
    serving_grams: 100,
    per100: n(132, 28, 0, 1, 0, 0, 247, {
      vitamin_d: 1.7,
      vitamin_b12: 2.2,
      potassium: 237,
      saturated_fat: 0.3,
      unsaturated_fat: 0.3,
    }),
    diet: ['pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['fish'],
  },
  {
    id: 'shrimp',
    name: 'Shrimp',
    category: 'Protein',
    aliases: ['shrimp', 'prawns', 'grilled shrimp'],
    serving_label: 'about 8 shrimp',
    serving_grams: 100,
    per100: n(99, 24, 0.2, 0.3, 0, 0, 111, {
      potassium: 259,
      calcium: 70,
      iron: 0.5,
      vitamin_b12: 1.1,
      cholesterol: 189,
      saturated_fat: 0.1,
      unsaturated_fat: 0.2,
    }),
    diet: ['pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['shellfish'],
  },
  {
    id: 'lean-ground-beef',
    name: 'Lean ground beef',
    category: 'Protein',
    aliases: ['ground beef', 'beef', 'steak', 'lean beef'],
    serving_label: '4 oz cooked',
    serving_grams: 113,
    per100: n(176, 20, 0, 10, 0, 0, 72, {
      iron: 2.3,
      vitamin_b12: 2.1,
      potassium: 318,
      cholesterol: 65,
      saturated_fat: 3.9,
      unsaturated_fat: 4.8,
    }),
    diet: ['gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'chickpeas',
    name: 'Chickpeas',
    category: 'Protein',
    aliases: ['chickpeas', 'chickpea', 'garbanzo beans', 'garbanzo'],
    serving_label: '¾ cup',
    serving_grams: 130,
    per100: n(164, 8.9, 27.4, 2.6, 7.6, 4.8, 7, {
      iron: 2.9,
      potassium: 291,
      calcium: 49,
      vitamin_c: 1.3,
      saturated_fat: 0.3,
      unsaturated_fat: 2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'black-beans',
    name: 'Black beans',
    category: 'Protein',
    aliases: ['black beans', 'black bean', 'beans'],
    serving_label: '¾ cup',
    serving_grams: 130,
    per100: n(132, 8.9, 23.7, 0.5, 8.7, 0.3, 17, {
      iron: 2.1,
      potassium: 355,
      calcium: 27,
      saturated_fat: 0.1,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'edamame',
    name: 'Shelled edamame',
    category: 'Protein',
    aliases: ['edamame', 'soybeans'],
    serving_label: '¾ cup',
    serving_grams: 100,
    per100: n(121, 11.9, 8.9, 5.2, 5.2, 2.2, 6, {
      calcium: 63,
      iron: 2.3,
      potassium: 436,
      vitamin_c: 6.1,
      saturated_fat: 0.7,
      unsaturated_fat: 2.3,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['soy'],
  },
  {
    id: 'lentils',
    name: 'Cooked lentils',
    category: 'Protein',
    aliases: ['lentils', 'lentil', 'dal', 'daal'],
    serving_label: '1 cup cooked',
    serving_grams: 198,
    per100: n(116, 9, 20.1, 0.4, 7.9, 1.8, 2, {
      iron: 3.3,
      potassium: 369,
      calcium: 19,
      saturated_fat: 0.1,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'tempeh',
    name: 'Tempeh',
    category: 'Protein',
    aliases: ['tempeh'],
    serving_label: 'about 100 g',
    serving_grams: 100,
    per100: n(192, 20.3, 7.6, 10.8, 0, 3, 9, {
      calcium: 111,
      iron: 2.7,
      potassium: 412,
      vitamin_b12: 0.1,
      saturated_fat: 2.2,
      unsaturated_fat: 7.6,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['soy'],
  },
  {
    id: 'turkey-breast',
    name: 'Roast turkey breast',
    category: 'Protein',
    aliases: ['turkey', 'turkey breast', 'deli turkey'],
    serving_label: '3 oz',
    serving_grams: 85,
    per100: n(104, 17.1, 2, 2.5, 0, 1.5, 700, {
      potassium: 280,
      saturated_fat: 0.7,
      unsaturated_fat: 1.2,
    }),
    diet: ['gluten_free', 'dairy_free'],
    allergens: [],
  },

  // ------------------------------------------------------------------ Grains
  {
    id: 'white-rice',
    name: 'Steamed white rice',
    category: 'Grains',
    aliases: ['white rice', 'rice', 'steamed rice', 'jasmine rice'],
    serving_label: '1 cup cooked',
    serving_grams: 180,
    per100: n(130, 2.7, 28.2, 0.3, 0.4, 0.1, 1, {
      potassium: 35,
      calcium: 10,
      iron: 0.2,
      saturated_fat: 0.1,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'brown-rice',
    name: 'Brown rice',
    category: 'Grains',
    aliases: ['brown rice', 'wild rice'],
    serving_label: '1 cup cooked',
    serving_grams: 180,
    per100: n(123, 2.7, 25.6, 1, 1.6, 0.2, 4, {
      potassium: 86,
      calcium: 10,
      iron: 0.6,
      saturated_fat: 0.2,
      unsaturated_fat: 0.6,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'quinoa',
    name: 'Quinoa',
    category: 'Grains',
    aliases: ['quinoa', 'cooked quinoa'],
    serving_label: '1 cup cooked',
    serving_grams: 160,
    per100: n(120, 4.4, 21.3, 1.9, 2.8, 0.9, 7, {
      potassium: 172,
      calcium: 17,
      iron: 1.5,
      saturated_fat: 0.2,
      unsaturated_fat: 1.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'oats',
    name: 'Rolled oats',
    category: 'Grains',
    aliases: ['oats', 'oatmeal', 'rolled oats', 'porridge'],
    serving_label: '½ cup dry',
    serving_grams: 50,
    per100: n(379, 13.2, 67.7, 6.5, 10.1, 0.8, 6, {
      iron: 4.3,
      calcium: 52,
      potassium: 362,
      saturated_fat: 1.2,
      unsaturated_fat: 3.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'whole-wheat-bread',
    name: 'Whole wheat bread',
    category: 'Grains',
    aliases: ['whole wheat bread', 'wheat bread', 'whole wheat toast', 'wheat toast', 'toast', 'bread'],
    serving_label: '1 slice',
    serving_grams: 45,
    per100: n(247, 13, 41, 3.4, 6.8, 4.3, 400, {
      calcium: 150,
      iron: 2.5,
      potassium: 250,
      saturated_fat: 0.7,
      unsaturated_fat: 1.4,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'dairy_free'],
    allergens: ['wheat'],
  },
  {
    id: 'sourdough',
    name: 'Sourdough bread',
    category: 'Grains',
    aliases: ['sourdough toast', 'toasted sourdough', 'seeded sourdough toast', 'sourdough', 'sourdough bread', 'seeded sourdough'],
    serving_label: '1 thick slice',
    serving_grams: 60,
    per100: n(289, 11.7, 56, 1.6, 2.4, 2.3, 602, {
      iron: 3,
      calcium: 30,
      potassium: 117,
      saturated_fat: 0.3,
      unsaturated_fat: 0.7,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'dairy_free'],
    allergens: ['wheat'],
  },
  {
    id: 'whole-wheat-pasta',
    name: 'Whole wheat pasta',
    category: 'Grains',
    aliases: ['pasta', 'whole wheat pasta', 'spaghetti', 'penne', 'noodles'],
    serving_label: '1 cup cooked',
    serving_grams: 180,
    per100: n(124, 5.3, 26.5, 0.5, 3.9, 0.8, 3, {
      iron: 1.3,
      potassium: 44,
      saturated_fat: 0.1,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'dairy_free'],
    allergens: ['wheat'],
  },
  {
    id: 'sweet-potato',
    name: 'Roasted sweet potato',
    category: 'Vegetables',
    aliases: ['sweet potato', 'roasted sweet potato', 'yam'],
    serving_label: '1 medium',
    serving_grams: 170,
    per100: n(90, 2, 20.7, 0.2, 3.3, 6.5, 36, {
      vitamin_a: 961,
      vitamin_c: 19.6,
      potassium: 475,
      calcium: 38,
      iron: 0.8,
      saturated_fat: 0.1,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'granola',
    name: 'Granola',
    category: 'Grains',
    aliases: ['granola', 'granola clusters'],
    serving_label: 'about ⅓ cup',
    serving_grams: 45,
    per100: n(471, 10, 64, 20, 7, 24, 50, {
      iron: 3,
      calcium: 60,
      potassium: 350,
      saturated_fat: 3.5,
      unsaturated_fat: 9,
    }),
    diet: ['vegetarian'],
    allergens: ['tree_nuts', 'wheat'],
  },

  // -------------------------------------------------------------- Vegetables
  {
    id: 'broccoli',
    name: 'Roasted broccoli',
    category: 'Vegetables',
    aliases: ['broccoli', 'roasted broccoli', 'steamed broccoli'],
    serving_label: '1 cup',
    serving_grams: 100,
    per100: n(45, 3.5, 6.5, 1.5, 2.6, 1.4, 25, {
      vitamin_c: 65,
      vitamin_a: 62,
      calcium: 40,
      iron: 0.7,
      potassium: 293,
      saturated_fat: 0.2,
      unsaturated_fat: 1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'spinach',
    name: 'Baby spinach',
    category: 'Vegetables',
    aliases: ['spinach', 'baby spinach'],
    serving_label: '2 cups',
    serving_grams: 60,
    per100: n(23, 2.9, 3.6, 0.4, 2.2, 0.4, 79, {
      iron: 2.7,
      calcium: 99,
      potassium: 558,
      vitamin_a: 469,
      vitamin_c: 28,
      saturated_fat: 0.1,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'salad-greens',
    name: 'Mixed salad greens',
    category: 'Vegetables',
    aliases: ['salad greens', 'mixed greens', 'spring mix', 'lettuce', 'greens', 'side salad'],
    serving_label: 'about 2 cups',
    serving_grams: 85,
    per100: n(17, 1.4, 2.9, 0.2, 1.8, 0.8, 28, {
      vitamin_a: 250,
      vitamin_c: 15,
      potassium: 194,
      calcium: 36,
      iron: 0.8,
      saturated_fat: 0.1,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'cherry-tomatoes',
    name: 'Cherry tomatoes',
    category: 'Vegetables',
    aliases: ['cherry tomatoes', 'tomatoes', 'tomato'],
    serving_label: 'about ¾ cup',
    serving_grams: 100,
    per100: n(18, 0.9, 3.9, 0.2, 1.2, 2.6, 5, {
      vitamin_a: 42,
      vitamin_c: 13.7,
      potassium: 237,
      saturated_fat: 0.1,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'cucumber',
    name: 'Cucumber',
    category: 'Vegetables',
    aliases: ['cucumber', 'cucumbers'],
    serving_label: 'about ⅔ cup sliced',
    serving_grams: 100,
    per100: n(15, 0.7, 3.6, 0.1, 0.5, 1.7, 2, {
      potassium: 147,
      vitamin_c: 2.8,
      vitamin_a: 5,
      saturated_fat: 0,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'carrots',
    name: 'Roasted carrots',
    category: 'Vegetables',
    aliases: ['carrots', 'carrot', 'roasted carrots', 'shredded carrot'],
    serving_label: '1 cup',
    serving_grams: 100,
    per100: n(41, 0.9, 9.6, 0.2, 2.8, 4.7, 70, {
      vitamin_a: 835,
      vitamin_c: 3.6,
      potassium: 320,
      calcium: 33,
      iron: 0.3,
      saturated_fat: 0,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'mushrooms',
    name: 'Sautéed mushrooms',
    category: 'Vegetables',
    aliases: ['mushrooms', 'mushroom', 'sauteed mushrooms'],
    serving_label: '1 cup',
    serving_grams: 100,
    per100: n(35, 2.2, 3.3, 1.7, 1, 1.5, 5, {
      potassium: 318,
      vitamin_d: 0.2,
      saturated_fat: 0.3,
      unsaturated_fat: 1.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'bell-pepper',
    name: 'Bell pepper',
    category: 'Vegetables',
    aliases: ['bell pepper', 'red pepper', 'capsicum', 'peppers'],
    serving_label: '1 medium',
    serving_grams: 100,
    per100: n(31, 1, 6, 0.3, 2.1, 4.2, 4, {
      vitamin_a: 157,
      vitamin_c: 128,
      potassium: 211,
      saturated_fat: 0,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'brussels-sprouts',
    name: 'Roasted Brussels sprouts',
    category: 'Vegetables',
    aliases: ['brussels sprouts', 'brussel sprouts', 'brussels sprout'],
    serving_label: '1 cup',
    serving_grams: 100,
    per100: n(56, 3.4, 8.9, 2.2, 3.8, 2.2, 20, {
      vitamin_c: 85,
      vitamin_a: 38,
      potassium: 389,
      calcium: 42,
      iron: 1.4,
      saturated_fat: 0.4,
      unsaturated_fat: 1.5,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },

  // ------------------------------------------------------------------- Fruit
  {
    id: 'banana',
    name: 'Banana',
    category: 'Fruit',
    aliases: ['banana', 'bananas'],
    serving_label: '1 medium',
    serving_grams: 118,
    per100: n(89, 1.1, 22.8, 0.3, 2.6, 12.2, 1, {
      potassium: 358,
      vitamin_c: 8.7,
      calcium: 5,
      iron: 0.3,
      saturated_fat: 0.1,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'apple',
    name: 'Apple',
    category: 'Fruit',
    aliases: ['apple', 'apples'],
    serving_label: '1 medium',
    serving_grams: 182,
    per100: n(52, 0.3, 13.8, 0.2, 2.4, 10.4, 1, {
      vitamin_c: 4.6,
      potassium: 107,
      calcium: 6,
      saturated_fat: 0,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'blueberries',
    name: 'Blueberries',
    category: 'Fruit',
    aliases: ['blueberries', 'blueberry'],
    serving_label: 'about ⅔ cup',
    serving_grams: 100,
    per100: n(57, 0.7, 14.5, 0.3, 2.4, 10, 1, {
      vitamin_c: 9.7,
      potassium: 77,
      vitamin_a: 3,
      calcium: 6,
      iron: 0.3,
      saturated_fat: 0,
      unsaturated_fat: 0.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'strawberries',
    name: 'Strawberries',
    category: 'Fruit',
    aliases: ['strawberries', 'strawberry'],
    serving_label: 'about 1 cup sliced',
    serving_grams: 150,
    per100: n(32, 0.7, 7.7, 0.3, 2, 4.9, 1, {
      vitamin_c: 58.8,
      potassium: 153,
      calcium: 16,
      iron: 0.4,
      saturated_fat: 0,
      unsaturated_fat: 0.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'raspberries',
    name: 'Raspberries',
    category: 'Fruit',
    aliases: ['raspberries', 'raspberry'],
    serving_label: 'about ¾ cup',
    serving_grams: 100,
    per100: n(52, 1.2, 11.9, 0.7, 6.5, 4.4, 1, {
      vitamin_c: 26.2,
      potassium: 151,
      calcium: 25,
      iron: 0.7,
      saturated_fat: 0,
      unsaturated_fat: 0.3,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'avocado',
    name: 'Avocado',
    category: 'Fruit',
    aliases: ['avocado', 'avocados'],
    serving_label: '½ medium avocado',
    serving_grams: 75,
    per100: n(160, 2, 8.5, 14.7, 6.7, 0.7, 7, {
      potassium: 485,
      vitamin_c: 10,
      vitamin_a: 7,
      calcium: 12,
      iron: 0.6,
      saturated_fat: 2.1,
      unsaturated_fat: 11.5,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'orange',
    name: 'Orange',
    category: 'Fruit',
    aliases: ['orange', 'oranges', 'mandarin', 'clementine'],
    serving_label: '1 medium',
    serving_grams: 140,
    per100: n(47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, {
      vitamin_c: 53.2,
      potassium: 181,
      calcium: 40,
      saturated_fat: 0,
      unsaturated_fat: 0,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },

  // ------------------------------------------------------------ Fats & seeds
  {
    id: 'olive-oil',
    name: 'Olive oil',
    category: 'Fats & seeds',
    aliases: ['olive oil', 'extra virgin olive oil'],
    serving_label: '1 tbsp',
    serving_grams: 15,
    per100: n(884, 0, 0, 100, 0, 0, 2, {
      saturated_fat: 13.8,
      unsaturated_fat: 86.2,
      vitamin_a: 0,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'almond-butter',
    name: 'Almond butter',
    category: 'Fats & seeds',
    aliases: ['almond butter'],
    serving_label: '2 tbsp',
    serving_grams: 32,
    per100: n(614, 21, 18.8, 55.5, 10.3, 4.4, 17, {
      calcium: 269,
      iron: 3.7,
      potassium: 733,
      saturated_fat: 4.2,
      unsaturated_fat: 44.8,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['tree_nuts'],
  },
  {
    id: 'peanut-butter',
    name: 'Peanut butter',
    category: 'Fats & seeds',
    aliases: ['peanut butter'],
    serving_label: '2 tbsp',
    serving_grams: 32,
    per100: n(588, 25, 20, 50, 6, 9, 429, {
      potassium: 558,
      calcium: 43,
      iron: 1.9,
      saturated_fat: 10.3,
      unsaturated_fat: 35,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['peanuts'],
  },
  {
    id: 'almonds',
    name: 'Almonds',
    category: 'Fats & seeds',
    aliases: ['almonds', 'almond'],
    serving_label: 'about 23 almonds',
    serving_grams: 28,
    per100: n(579, 21.2, 21.6, 49.9, 12.5, 4.4, 1, {
      calcium: 269,
      iron: 3.7,
      potassium: 733,
      saturated_fat: 3.8,
      unsaturated_fat: 40.3,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['tree_nuts'],
  },
  {
    id: 'walnuts',
    name: 'Walnuts',
    category: 'Fats & seeds',
    aliases: ['walnuts', 'walnut'],
    serving_label: 'about 14 halves',
    serving_grams: 28,
    per100: n(654, 15.2, 13.7, 65.2, 6.7, 2.6, 2, {
      potassium: 441,
      calcium: 98,
      iron: 2.9,
      saturated_fat: 6.1,
      unsaturated_fat: 53.9,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['tree_nuts'],
  },
  {
    id: 'chia-seeds',
    name: 'Chia seeds',
    category: 'Fats & seeds',
    aliases: ['chia seeds', 'chia'],
    serving_label: '1 tbsp',
    serving_grams: 15,
    per100: n(486, 16.5, 42.1, 30.7, 34.4, 0, 16, {
      calcium: 631,
      iron: 7.7,
      potassium: 407,
      saturated_fat: 3.3,
      unsaturated_fat: 24.9,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'hummus',
    name: 'Hummus',
    category: 'Fats & seeds',
    aliases: ['hummus', 'houmous'],
    serving_label: '¼ cup',
    serving_grams: 60,
    per100: n(166, 7.9, 14.3, 9.6, 6, 0.3, 379, {
      iron: 2.4,
      calcium: 38,
      potassium: 228,
      vitamin_c: 6,
      saturated_fat: 1.4,
      unsaturated_fat: 7.6,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['sesame'],
  },
  {
    id: 'pumpkin-seeds',
    name: 'Pumpkin seeds',
    category: 'Fats & seeds',
    aliases: ['pumpkin seeds', 'pepitas'],
    serving_label: 'about ¼ cup',
    serving_grams: 28,
    per100: n(559, 30.2, 10.7, 49.1, 6, 1.4, 7, {
      iron: 8.8,
      potassium: 809,
      calcium: 46,
      saturated_fat: 8.7,
      unsaturated_fat: 36.4,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },

  // ------------------------------------------------------------------- Dairy
  {
    id: 'whole-milk',
    name: 'Whole milk',
    category: 'Dairy',
    aliases: ['whole milk', 'milk'],
    serving_label: '1 cup',
    serving_grams: 240,
    per100: n(61, 3.2, 4.8, 3.3, 0, 5.1, 43, {
      calcium: 113,
      vitamin_d: 1.3,
      vitamin_b12: 0.5,
      potassium: 132,
      saturated_fat: 1.9,
      unsaturated_fat: 1.1,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'almond-milk',
    name: 'Unsweetened almond milk',
    category: 'Dairy',
    aliases: ['almond milk', 'unsweetened almond milk'],
    serving_label: '1 cup',
    serving_grams: 240,
    per100: n(15, 0.6, 0.6, 1.2, 0.3, 0.2, 72, {
      calcium: 184,
      vitamin_d: 1,
      potassium: 67,
      saturated_fat: 0.1,
      unsaturated_fat: 1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['tree_nuts'],
  },
  {
    id: 'cheddar',
    name: 'Cheddar cheese',
    category: 'Dairy',
    aliases: ['cheddar', 'cheddar cheese', 'cheese'],
    serving_label: '1 slice (28 g)',
    serving_grams: 28,
    per100: n(403, 22.9, 3.1, 33.1, 0, 0.5, 653, {
      calcium: 721,
      vitamin_b12: 1.1,
      potassium: 98,
      saturated_fat: 19,
      unsaturated_fat: 9.5,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'feta',
    name: 'Feta cheese',
    category: 'Dairy',
    aliases: ['feta', 'feta cheese'],
    serving_label: 'about 2 tbsp crumbled',
    serving_grams: 30,
    per100: n(264, 14.2, 4.1, 21.3, 0, 4.1, 917, {
      calcium: 493,
      potassium: 62,
      vitamin_b12: 1.7,
      saturated_fat: 13.8,
      unsaturated_fat: 5.6,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },

  // ------------------------------------------------------------------- Meals
  {
    id: 'berry-yogurt-bowl',
    name: 'Berry yogurt bowl',
    category: 'Meals',
    aliases: ['berry yogurt bowl', 'yogurt bowl', 'yogurt with berries and granola', 'greek yogurt bowl', 'granola bowl', 'berry bowl'],
    serving_label: '1 bowl',
    serving_grams: 330,
    per100: n(118, 6.2, 16.8, 3.1, 2, 9.6, 32, {
      calcium: 95,
      vitamin_c: 22,
      iron: 0.8,
      potassium: 190,
      vitamin_b12: 0.3,
      vitamin_a: 35,
      saturated_fat: 1.1,
      unsaturated_fat: 1.3,
    }),
    diet: ['vegetarian'],
    allergens: ['dairy', 'tree_nuts', 'wheat'],
    image: '/images/berry-bowl.jpg',
  },
  {
    id: 'avocado-toast',
    name: 'Avocado toast with egg',
    category: 'Meals',
    aliases: ['avocado toast', 'avocado toast with egg', 'egg toast', 'avocado egg toast'],
    serving_label: '2 slices',
    serving_grams: 220,
    per100: n(181, 7.3, 18.1, 9.5, 3.8, 1.6, 268, {
      potassium: 320,
      vitamin_c: 8,
      iron: 1.2,
      calcium: 38,
      vitamin_b12: 0.3,
      vitamin_a: 60,
      saturated_fat: 2.1,
      unsaturated_fat: 6.6,
    }),
    diet: ['vegetarian'],
    allergens: ['wheat', 'eggs'],
    image: '/images/avocado-toast.jpg',
  },
  {
    id: 'chicken-grain-bowl',
    name: 'Lemon herb chicken grain bowl',
    category: 'Meals',
    aliases: ['chicken grain bowl', 'chicken and rice bowl', 'chicken rice and broccoli', 'chicken rice bowl', 'grilled chicken bowl', 'chicken bowl'],
    serving_label: '1 bowl',
    serving_grams: 400,
    per100: n(137, 11.3, 15.6, 3.6, 2.4, 1.6, 175, {
      potassium: 310,
      vitamin_c: 22,
      iron: 1.2,
      calcium: 28,
      vitamin_a: 95,
      saturated_fat: 0.8,
      unsaturated_fat: 2.2,
    }),
    diet: ['pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
    image: '/images/chicken-bowl.jpg',
  },
  {
    id: 'salmon-grain-bowl',
    name: 'Miso salmon grain bowl',
    category: 'Meals',
    aliases: ['miso salmon grain bowl', 'salmon bowl', 'salmon rice bowl', 'miso salmon bowl', 'teriyaki salmon bowl', 'salmon grain bowl'],
    serving_label: '1 bowl',
    serving_grams: 420,
    per100: n(156, 9.5, 17.6, 5.6, 2.5, 2.1, 226, {
      potassium: 360,
      vitamin_c: 10,
      calcium: 31,
      iron: 1.1,
      vitamin_d: 4.1,
      vitamin_b12: 1.2,
      vitamin_a: 140,
      saturated_fat: 1.1,
      unsaturated_fat: 3.5,
    }),
    diet: ['pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['fish', 'soy', 'sesame'],
    image: '/images/salmon-bowl.jpg',
  },
  {
    id: 'oatmeal-pb-banana',
    name: 'Peanut butter banana oatmeal',
    category: 'Meals',
    aliases: ['peanut butter banana oatmeal', 'oatmeal with peanut butter and banana', 'oatmeal bowl', 'banana oatmeal'],
    serving_label: '1 bowl',
    serving_grams: 320,
    per100: n(171, 5.5, 24.3, 6, 3.5, 8, 58, {
      potassium: 280,
      calcium: 35,
      iron: 1.4,
      vitamin_c: 2,
      saturated_fat: 1.1,
      unsaturated_fat: 3.1,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'dairy_free'],
    allergens: ['peanuts'],
  },
  {
    id: 'mediterranean-quinoa-salad',
    name: 'Mediterranean quinoa salad',
    category: 'Meals',
    aliases: ['mediterranean quinoa salad', 'mediterranean salad', 'quinoa salad', 'greek salad'],
    serving_label: '1 bowl',
    serving_grams: 300,
    per100: n(128, 4.4, 15.2, 6, 3.1, 2.3, 212, {
      potassium: 260,
      vitamin_c: 14,
      calcium: 80,
      iron: 1.4,
      vitamin_a: 75,
      saturated_fat: 1.4,
      unsaturated_fat: 4,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'turkey-avocado-sandwich',
    name: 'Turkey avocado sandwich',
    category: 'Meals',
    aliases: ['turkey avocado sandwich', 'turkey sandwich', 'sandwich'],
    serving_label: '1 sandwich',
    serving_grams: 260,
    per100: n(205, 13.1, 21.2, 8.2, 3.2, 2.8, 430, {
      potassium: 330,
      vitamin_c: 6,
      calcium: 55,
      iron: 1.6,
      saturated_fat: 1.6,
      unsaturated_fat: 5.1,
    }),
    diet: ['dairy_free'],
    allergens: ['wheat'],
  },
  {
    id: 'tofu-stir-fry',
    name: 'Tofu vegetable stir-fry',
    category: 'Meals',
    aliases: ['tofu stir fry', 'tofu stir-fry', 'vegetable stir fry', 'vegetable stir-fry', 'stir fry', 'stir-fry'],
    serving_label: '1 bowl',
    serving_grams: 350,
    per100: n(116, 7, 11.5, 5.1, 2.2, 3.2, 290, {
      potassium: 280,
      vitamin_c: 32,
      calcium: 95,
      iron: 1.8,
      vitamin_a: 175,
      saturated_fat: 0.8,
      unsaturated_fat: 3.2,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: ['soy', 'sesame'],
  },
  {
    id: 'lentil-soup',
    name: 'Lentil soup',
    category: 'Meals',
    aliases: ['lentil soup', 'lentil dal', 'dal', 'daal', 'lentil curry'],
    serving_label: '1 bowl',
    serving_grams: 350,
    per100: n(72, 4.6, 11.4, 1.4, 3.2, 1.8, 210, {
      potassium: 215,
      vitamin_c: 3,
      calcium: 22,
      iron: 1.4,
      vitamin_a: 60,
      saturated_fat: 0.2,
      unsaturated_fat: 0.9,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'margherita-pizza',
    name: 'Margherita pizza',
    category: 'Meals',
    aliases: ['margherita pizza', 'pizza slice', 'pizza'],
    serving_label: '1 slice',
    serving_grams: 120,
    per100: n(266, 11, 33, 10, 2.3, 3.6, 598, {
      calcium: 180,
      iron: 1.8,
      potassium: 180,
      vitamin_c: 5,
      saturated_fat: 4.5,
      unsaturated_fat: 3.6,
    }),
    diet: ['vegetarian'],
    allergens: ['wheat', 'dairy'],
  },
  {
    id: 'cheeseburger',
    name: 'Cheeseburger',
    category: 'Meals',
    aliases: ['cheeseburger', 'burger', 'hamburger'],
    serving_label: '1 burger',
    serving_grams: 220,
    per100: n(263, 14.6, 21.4, 13.2, 1.5, 4.2, 420, {
      calcium: 120,
      iron: 2.4,
      potassium: 250,
      vitamin_b12: 1.1,
      saturated_fat: 5.5,
      unsaturated_fat: 5.2,
    }),
    diet: [],
    allergens: ['wheat', 'dairy', 'sesame'],
  },
  {
    id: 'chicken-caesar-salad',
    name: 'Chicken Caesar salad',
    category: 'Meals',
    aliases: ['chicken caesar salad', 'caesar salad', 'chicken salad'],
    serving_label: '1 bowl',
    serving_grams: 340,
    per100: n(148, 12.8, 3.5, 9.2, 1.2, 1.3, 290, {
      calcium: 85,
      iron: 1,
      potassium: 260,
      vitamin_a: 160,
      vitamin_c: 12,
      vitamin_b12: 0.5,
      saturated_fat: 2.1,
      unsaturated_fat: 5.6,
    }),
    diet: [],
    allergens: ['dairy', 'eggs', 'fish', 'wheat'],
  },
  {
    id: 'french-fries',
    name: 'French fries',
    category: 'Meals',
    aliases: ['french fries', 'fries', 'chips'],
    serving_label: '1 medium order',
    serving_grams: 117,
    per100: n(312, 3.4, 41.4, 14.7, 3.8, 0.3, 210, {
      potassium: 579,
      vitamin_c: 10,
      calcium: 18,
      iron: 0.8,
      saturated_fat: 2.3,
      unsaturated_fat: 11.2,
    }),
    diet: ['dairy_free'],
    allergens: [],
  },
  {
    id: 'salmon-avocado-roll',
    name: 'Salmon avocado roll',
    category: 'Meals',
    aliases: ['salmon avocado roll', 'sushi roll', 'sushi', 'california roll'],
    serving_label: '8 pieces',
    serving_grams: 200,
    per100: n(145, 7.2, 20.5, 4.1, 1.4, 4, 310, {
      potassium: 230,
      vitamin_c: 4,
      calcium: 20,
      iron: 0.7,
      vitamin_d: 3,
      vitamin_b12: 1.1,
      saturated_fat: 0.8,
      unsaturated_fat: 2.7,
    }),
    diet: ['pescatarian', 'dairy_free'],
    allergens: ['fish', 'soy', 'sesame'],
  },
  {
    id: 'protein-smoothie',
    name: 'Berry protein smoothie',
    category: 'Drinks',
    aliases: ['protein smoothie', 'berry smoothie', 'smoothie'],
    serving_label: '1 large glass',
    serving_grams: 400,
    per100: n(74, 6, 9, 1.5, 1.2, 6, 35, {
      potassium: 220,
      calcium: 150,
      vitamin_c: 18,
      vitamin_d: 1,
      vitamin_b12: 0.6,
      iron: 0.5,
      saturated_fat: 0.6,
      unsaturated_fat: 0.7,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },

  // ------------------------------------------------------------ Drinks/Treats
  {
    id: 'iced-latte',
    name: 'Iced latte',
    category: 'Drinks',
    aliases: ['iced latte', 'latte', 'coffee with milk', 'iced coffee'],
    serving_label: '12 oz',
    serving_grams: 350,
    per100: n(42, 2.2, 4.2, 1.9, 0, 4, 30, {
      calcium: 85,
      potassium: 110,
      vitamin_d: 0.5,
      vitamin_b12: 0.2,
      saturated_fat: 1.1,
      unsaturated_fat: 0.6,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'dark-chocolate',
    name: 'Dark chocolate (70%)',
    category: 'Treats',
    aliases: ['dark chocolate', 'chocolate'],
    serving_label: '2 squares',
    serving_grams: 20,
    per100: n(598, 7.8, 45.9, 42.6, 10.9, 24, 20, {
      potassium: 715,
      calcium: 73,
      iron: 11.9,
      vitamin_a: 2,
      saturated_fat: 24.5,
      unsaturated_fat: 14.7,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
  {
    id: 'butter',
    name: 'Butter',
    category: 'Fats & seeds',
    aliases: ['butter', 'salted butter', 'unsalted butter'],
    serving_label: '1 tbsp',
    serving_grams: 14,
    per100: n(717, 0.9, 0.1, 81, 0, 0.1, 643, {
      potassium: 24,
      calcium: 24,
      vitamin_a: 684,
      saturated_fat: 51,
      unsaturated_fat: 23,
      cholesterol: 215,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'cappuccino',
    name: 'Cappuccino',
    category: 'Drinks',
    aliases: ['cappuccino', 'cappuccino with milk', 'flat white'],
    serving_label: '1 small cup (8 fl oz)',
    serving_grams: 240,
    per100: n(34, 2.2, 3.4, 1.4, 0, 3.1, 28, {
      potassium: 110,
      calcium: 85,
      vitamin_d: 0.4,
      vitamin_b12: 0.2,
      saturated_fat: 0.9,
      unsaturated_fat: 0.4,
    }),
    diet: ['vegetarian', 'pescatarian', 'gluten_free'],
    allergens: ['dairy'],
  },
  {
    id: 'black-coffee',
    name: 'Black coffee',
    category: 'Drinks',
    aliases: ['black coffee', 'brewed coffee', 'coffee', 'americano', 'espresso'],
    serving_label: '1 cup (8 fl oz)',
    serving_grams: 240,
    per100: n(2, 0.1, 0, 0, 0, 0, 2, {
      potassium: 49,
    }),
    diet: ['vegetarian', 'vegan', 'pescatarian', 'gluten_free', 'dairy_free'],
    allergens: [],
  },
];

export const FOOD_BY_ID: Record<string, FoodSeed> = Object.fromEntries(FOOD_DATABASE.map((f) => [f.id, f]));

export function seedOption(seed: FoodSeed): FoodOption {
  return {
    id: seed.id,
    name: seed.name,
    brand: seed.brand,
    category: seed.category,
    serving_label: seed.serving_label,
    serving_grams: seed.serving_grams,
    per100: seed.per100,
    diet: seed.diet,
    allergens: seed.allergens,
    source: 'library',
    image: seed.image,
  };
}

const BARE_SERVING_UNITS = new Set([
  'serving',
  'servings',
  'g',
  'gram',
  'grams',
  'oz',
  'ounce',
  'ounces',
  'cup',
  'cups',
  'tbsp',
  'tsp',
  'piece',
  'pieces',
  'slice',
  'slices',
  'bowl',
  'bowls',
  'meal',
  'meals',
  'item',
  'items',
  'can',
  'cans',
  'fillet',
  'fillets',
  'handful',
  'handfuls',
]);

/**
 * Saved foods store a full serving label in `serving_unit` (for example
 * "1 cup (170 g)" or "about 8 shrimp"). Legacy or external rows may only have
 * a bare unit plus a numeric `serving_size`; prefix the count only in that case.
 */
export function savedFoodServingLabel(food: Pick<SavedFood, 'serving_size' | 'serving_unit'>): string {
  const unit = (food.serving_unit ?? '').trim();
  const size = Number.isFinite(food.serving_size) && food.serving_size > 0 ? round1(food.serving_size) : 1;
  if (!unit) return `${size} ${size === 1 ? 'serving' : 'servings'}`;
  if (BARE_SERVING_UNITS.has(unit.toLowerCase())) {
    const plural = size !== 1 && /^(serving|cup|slice|piece|bowl|meal|item|can|fillet|handful)$/i.test(unit);
    return `${size} ${plural ? `${unit}s` : unit}`;
  }
  return unit;
}

export function savedFoodOption(food: SavedFood): FoodOption {
  const grams = food.serving_grams && food.serving_grams > 0 ? food.serving_grams : 100;
  const per100 = scaleNutrition(
    {
      ...EMPTY_NUTRITION,
      calories: food.calories,
      protein: food.protein,
      carbohydrates: food.carbohydrates,
      fat: food.fat,
      fiber: food.fiber,
      sugar: food.sugar,
      sodium: food.sodium,
    },
    100 / grams,
  );
  return {
    id: `saved:${food.id}`,
    savedId: food.id,
    name: food.name,
    brand: food.brand,
    category: 'Saved',
    serving_label: savedFoodServingLabel(food),
    serving_grams: grams,
    per100,
    diet: [],
    allergens: [],
    source: 'saved',
    isFavorite: food.is_favorite,
  };
}

export function optionNutrition(option: FoodOption, grams: number): Nutrition {
  return scaleNutrition(option.per100, grams / 100);
}

export function optionToFoodItem(option: FoodOption, grams: number, confidence = 1): FoodItem {
  const safeGrams = Math.max(0, grams);
  return {
    id: uid('item-'),
    name: option.name,
    grams: round1(safeGrams),
    confidence,
    nutrition: optionNutrition(option, safeGrams),
    is_estimated: false,
  };
}

export function seedItem(seedId: string, grams?: number, confidence = 0.9): FoodItem {
  const seed = FOOD_BY_ID[seedId];
  if (!seed) throw new Error(`Unknown food seed: ${seedId}`);
  return optionToFoodItem(seedOption(seed), grams ?? seed.serving_grams, confidence);
}

export function normalizeFoodText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function seedKeywords(seed: FoodSeed): string[] {
  const raw = [seed.name, ...seed.aliases, seed.id.replace(/-/g, ' ')];
  return Array.from(new Set(raw.map(normalizeFoodText).filter((k) => k.length >= 3))).sort((a, b) => b.length - a.length);
}

export function findSeedByName(name: string): FoodSeed | null {
  const norm = normalizeFoodText(name);
  if (!norm) return null;
  let best: { seed: FoodSeed; score: number } | null = null;
  for (const seed of FOOD_DATABASE) {
    for (const kw of seedKeywords(seed)) {
      const k = normalizeFoodText(kw);
      if (norm === k || norm === `${k}s` || norm === `${k}es`) {
        const score = k.length + 1000;
        if (!best || score > best.score) best = { seed, score };
      } else if (norm.includes(k) && k.length >= 4) {
        const score = k.length;
        if (!best || score > best.score) best = { seed, score };
      }
    }
  }
  return best?.seed ?? null;
}

export interface TextSeedMatch {
  seed: FoodSeed;
  index: number;
  length: number;
  keyword: string;
}

/** Find non-overlapping food mentions, preferring the longest phrase. */
export function findSeedsInText(text: string): TextSeedMatch[] {
  const norm = normalizeFoodText(text);
  if (!norm) return [];
  const candidates: (TextSeedMatch & { priority: number })[] = [];
  for (const seed of FOOD_DATABASE) {
    for (const kw of seedKeywords(seed)) {
      const pattern = new RegExp(`(^|\\s)${escapeRegex(kw)}(?:s|es)?(?=\\s|$)`, 'g');
      let m: RegExpExecArray | null;
      while ((m = pattern.exec(norm)) !== null) {
        const start = m.index + m[1].length;
        candidates.push({
          seed,
          index: start,
          length: kw.length,
          keyword: kw,
          priority: kw.length * 10 + (seed.category === 'Meals' ? 5 : 0),
        });
        if (m.index === pattern.lastIndex) pattern.lastIndex += 1;
      }
    }
  }
  candidates.sort((a, b) => b.priority - a.priority || a.index - b.index);
  const chosen: TextSeedMatch[] = [];
  for (const c of candidates) {
    const end = c.index + c.length;
    // Overlap is enough: the same food can appear twice in one phrase
    // (for example "1 fried egg and 3 scrambled eggs").
    const overlaps = chosen.some((x) => c.index < x.index + x.length && end > x.index);
    if (!overlaps) {
      chosen.push({ seed: c.seed, index: c.index, length: c.length, keyword: c.keyword });
    }
  }
  return chosen.sort((a, b) => a.index - b.index);
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  half: 0.5,
};

export function extractGrams(piece: string, seed: FoodSeed, keyword?: string): number {
  const gramsMatch = piece.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/i);
  if (gramsMatch) return Math.max(1, Number(gramsMatch[1]));
  const ozMatch = piece.match(/(\d+(?:\.\d+)?)\s*(?:oz|ounces?)\b/i);
  if (ozMatch) return Math.max(1, Math.round(Number(ozMatch[1]) * 28.3495));
  const lbMatch = piece.match(/(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/i);
  if (lbMatch) return Math.max(1, Math.round(Number(lbMatch[1]) * 453.592));
  const kw = keyword || normalizeFoodText(seed.name);
  const countMatch = piece
    .toLowerCase()
    .match(new RegExp(`(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|half|a|an)\\s+(?:large\\s+|medium\\s+|small\\s+|slices?\\s+of\\s+)?${escapeRegex(kw)}`));
  if (countMatch) {
    const raw = countMatch[1];
    const num = /^\d/.test(raw) ? Number(raw) : NUMBER_WORDS[raw] ?? 1;
    if (num > 0 && num <= 20) return Math.round(seed.serving_grams * num);
  }
  if (/\bhalf\b/i.test(piece)) return Math.round(seed.serving_grams * 0.5);
  return seed.serving_grams;
}

export function matchesDiet(seed: Pick<FoodSeed, 'diet'>, preferences: string[]): boolean {
  const prefs = preferences.filter((p) => p !== 'no_restrictions' && p !== 'other');
  if (prefs.length === 0) return true;
  if (prefs.includes('vegan')) return seed.diet.includes('vegan');
  return prefs.every((pref) => seed.diet.includes(pref as DietTag));
}

export function isAllergenSafe(seed: Pick<FoodSeed, 'allergens'>, allergies: string[]): boolean {
  const active = allergies.filter((a) => a !== 'other');
  if (active.length === 0) return true;
  return !seed.allergens.some((a) => active.includes(a));
}

export function searchFoods(
  query: string,
  category: string,
  savedFoods: SavedFood[] = [],
  tab: 'all' | 'library' | 'saved' | 'favorites' = 'all',
): FoodOption[] {
  const q = normalizeFoodText(query);
  let options: FoodOption[] = [];
  if (tab === 'all' || tab === 'library') {
    options = options.concat(
      FOOD_DATABASE.filter((seed) => category === 'All' || seed.category === category)
        .filter((seed) => {
          if (!q) return true;
          const haystack = normalizeFoodText([seed.name, seed.brand ?? '', ...seed.aliases, seed.category].join(' '));
          return q.split(' ').every((part) => haystack.includes(part));
        })
        .map(seedOption),
    );
  }
  if (tab === 'all' || tab === 'saved' || tab === 'favorites') {
    const saved = savedFoods
      .filter((f) => (tab === 'favorites' ? f.is_favorite : true))
      .filter((f) => {
        if (!q) return true;
        const haystack = normalizeFoodText([f.name, f.brand ?? '', f.serving_unit].join(' '));
        return q.split(' ').every((part) => haystack.includes(part));
      })
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
      .map(savedFoodOption);
    options = options.concat(saved);
  }
  return options;
}

export const SAMPLE_PLATES: { id: string; name: string; image: string; description: string }[] = [
  {
    id: 'salmon-bowl',
    name: 'Miso salmon bowl',
    image: '/images/salmon-bowl.jpg',
    description: 'Salmon, brown rice, edamame, avocado, cucumber and carrots',
  },
  {
    id: 'berry-bowl',
    name: 'Berry yogurt bowl',
    image: '/images/berry-bowl.jpg',
    description: 'Greek yogurt, granola, berries and chia',
  },
  {
    id: 'chicken-bowl',
    name: 'Chicken grain bowl',
    image: '/images/chicken-bowl.jpg',
    description: 'Grilled chicken, brown rice, broccoli, hummus and greens',
  },
  {
    id: 'avocado-toast',
    name: 'Avocado toast',
    image: '/images/avocado-toast.jpg',
    description: 'Sourdough, avocado, soft egg and tomatoes',
  },
];

export const SAMPLE_PLATE_ITEMS: Record<string, { name: string; grams: number; confidence: number }[]> = {
  'salmon-bowl': [
    { name: 'Grilled salmon', grams: 140, confidence: 0.94 },
    { name: 'Brown rice', grams: 160, confidence: 0.9 },
    { name: 'Shelled edamame', grams: 80, confidence: 0.88 },
    { name: 'Avocado', grams: 60, confidence: 0.86 },
    { name: 'Cucumber', grams: 70, confidence: 0.82 },
    { name: 'Roasted carrots', grams: 50, confidence: 0.81 },
  ],
  'berry-bowl': [
    { name: 'Plain Greek yogurt', grams: 170, confidence: 0.93 },
    { name: 'Granola', grams: 45, confidence: 0.9 },
    { name: 'Blueberries', grams: 60, confidence: 0.88 },
    { name: 'Strawberries', grams: 70, confidence: 0.87 },
    { name: 'Chia seeds', grams: 10, confidence: 0.8 },
  ],
  'chicken-bowl': [
    { name: 'Grilled chicken breast', grams: 150, confidence: 0.94 },
    { name: 'Brown rice', grams: 160, confidence: 0.89 },
    { name: 'Roasted broccoli', grams: 90, confidence: 0.9 },
    { name: 'Hummus', grams: 60, confidence: 0.84 },
    { name: 'Cherry tomatoes', grams: 80, confidence: 0.82 },
    { name: 'Mixed salad greens', grams: 50, confidence: 0.8 },
  ],
  'avocado-toast': [
    { name: 'Sourdough bread', grams: 60, confidence: 0.92 },
    { name: 'Avocado', grams: 75, confidence: 0.9 },
    { name: 'Soft-boiled egg', grams: 50, confidence: 0.88 },
    { name: 'Cherry tomatoes', grams: 60, confidence: 0.8 },
  ],
};

export function samplePlateItems(sampleId: string): FoodItem[] {
  const spec = SAMPLE_PLATE_ITEMS[sampleId];
  if (!spec) return [];
  return spec
    .map((s) => {
      const item = seedItemByName(s.name, s.grams, s.confidence);
      if (item) item.name = s.name;
      return item;
    })
    .filter((x): x is FoodItem => Boolean(x));
}

export function seedItemByName(name: string, grams?: number, confidence = 0.9): FoodItem | null {
  const seed = findSeedByName(name);
  if (!seed) return null;
  return optionToFoodItem(seedOption(seed), grams ?? seed.serving_grams, confidence);
}

export function sumFoodItems(items: FoodItem[]): Nutrition {
  return sumNutrition(items.map((i) => i.nutrition));
}

export function perServingOption(option: FoodOption): Nutrition {
  return optionNutrition(option, option.serving_grams);
}

export function roundMacro(value: number) {
  return Math.round(value * 10) / 10;
}

export function formatServing(option: Pick<FoodOption, 'serving_label' | 'serving_grams'>) {
  return `${option.serving_label} · ${round(option.serving_grams)} g`;
}
