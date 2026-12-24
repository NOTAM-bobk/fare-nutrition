import type {
  ChatMessage,
  FoodEntry,
  FoodItem,
  MealType,
  NutritionGoals,
  Profile,
  SavedFood,
  SavedMeal,
  WaterEntry,
} from '@/types';
import { seedItem, seedOption, optionNutrition, FOOD_BY_ID } from './foodDatabase';
import { sumItemsNutrition } from './nutrition';
import { dateKeyOf, round1 } from './utils';

export const DEMO_STORAGE_KEY = 'fare-demo-v1';
export const DEMO_ACTIVE_KEY = 'fare-demo-active';
export const DEMO_PROFILE_ID = 'demo-user-0001';

export interface DemoStore {
  profile: Profile;
  goals: NutritionGoals;
  entries: FoodEntry[];
  water: WaterEntry[];
  savedFoods: SavedFood[];
  savedMeals: SavedMeal[];
  messages: ChatMessage[];
}

function isoAt(daysAgo: number, time: string): string {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.toISOString();
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

interface PlanItem {
  time: string;
  meal: MealType;
  name?: string;
  image?: string;
  /** Force estimated/scan treatment. Defaults to true for multi-item plates and photos. */
  scan?: boolean;
  items: [string, number?][];
}

const BOWL_BERRY: PlanItem['items'] = [
  ['greek-yogurt', 170],
  ['granola', 45],
  ['blueberries', 60],
  ['strawberries', 70],
  ['chia-seeds', 10],
];

const BOWL_SALMON: PlanItem['items'] = [
  ['salmon', 140],
  ['brown-rice', 160],
  ['edamame', 80],
  ['avocado', 60],
  ['cucumber', 70],
  ['carrots', 50],
];

const BOWL_CHICKEN: PlanItem['items'] = [
  ['chicken-breast', 150],
  ['brown-rice', 160],
  ['broccoli', 90],
  ['hummus', 60],
  ['cherry-tomatoes', 80],
  ['salad-greens', 50],
];

const DAY_PLANS: Record<number, PlanItem[]> = {
  0: [
    { time: '08:10', meal: 'breakfast', name: 'Berry yogurt bowl', image: '/images/berry-bowl.jpg', scan: true, items: BOWL_BERRY },
    { time: '12:40', meal: 'lunch', name: 'Miso salmon grain bowl', image: '/images/salmon-bowl.jpg', scan: true, items: BOWL_SALMON },
    { time: '15:30', meal: 'snack', name: 'Avocado toast with egg', image: '/images/avocado-toast.jpg', scan: true, items: [['avocado-toast', 150]] },
  ],
  1: [
    { time: '07:55', meal: 'breakfast', items: [['oatmeal-pb-banana', 320]] },
    { time: '12:20', meal: 'lunch', name: 'Lemon herb chicken grain bowl', image: '/images/chicken-bowl.jpg', scan: true, items: BOWL_CHICKEN },
    { time: '15:40', meal: 'snack', name: 'Apple with almond butter', items: [['apple', 182], ['almond-butter', 32]] },
    { time: '19:10', meal: 'dinner', name: 'Lentil soup with sourdough', items: [['lentil-soup', 350], ['sourdough', 60]] },
  ],
  2: [
    { time: '08:30', meal: 'breakfast', name: 'Avocado toast with egg', image: '/images/avocado-toast.jpg', scan: true, items: [['avocado-toast', 220]] },
    { time: '12:45', meal: 'lunch', items: [['mediterranean-quinoa-salad', 300]] },
    { time: '16:00', meal: 'snack', items: [['iced-latte', 350]] },
    { time: '19:00', meal: 'dinner', items: [['chicken-caesar-salad', 340]] },
  ],
  3: [
    { time: '08:05', meal: 'breakfast', items: [['protein-smoothie', 400]] },
    { time: '12:30', meal: 'lunch', items: [['turkey-avocado-sandwich', 260]] },
    { time: '19:15', meal: 'dinner', name: 'Tofu stir-fry with brown rice', items: [['tofu-stir-fry', 300], ['brown-rice', 150]] },
  ],
  4: [
    { time: '08:20', meal: 'breakfast', name: 'Berry yogurt bowl', image: '/images/berry-bowl.jpg', scan: true, items: BOWL_BERRY },
    { time: '12:35', meal: 'lunch', name: 'Miso salmon grain bowl', image: '/images/salmon-bowl.jpg', scan: true, items: BOWL_SALMON },
    { time: '19:20', meal: 'dinner', name: 'Margherita pizza with side salad', items: [['margherita-pizza', 240], ['salad-greens', 85], ['olive-oil', 7]] },
  ],
  6: [
    { time: '08:10', meal: 'breakfast', name: 'Oats with banana', items: [['oats', 60], ['banana', 118]] },
    { time: '12:40', meal: 'lunch', name: 'Lemon herb chicken grain bowl', image: '/images/chicken-bowl.jpg', scan: true, items: BOWL_CHICKEN },
    { time: '19:00', meal: 'dinner', name: 'Salmon avocado roll with edamame', items: [['salmon-avocado-roll', 200], ['edamame', 80]] },
  ],
  7: [
    { time: '08:15', meal: 'breakfast', name: 'Berry yogurt bowl', image: '/images/berry-bowl.jpg', scan: true, items: BOWL_BERRY },
    { time: '12:30', meal: 'lunch', name: 'Lentil soup with sourdough', items: [['lentil-soup', 350], ['sourdough', 60]] },
    { time: '15:30', meal: 'snack', name: 'Dark chocolate & orange', items: [['dark-chocolate', 20], ['orange', 140]] },
    { time: '19:10', meal: 'dinner', name: 'Lemon herb chicken grain bowl', image: '/images/chicken-bowl.jpg', scan: true, items: BOWL_CHICKEN },
  ],
  8: [
    { time: '08:00', meal: 'breakfast', name: 'Avocado toast & iced latte', image: '/images/avocado-toast.jpg', scan: true, items: [['avocado-toast', 220], ['iced-latte', 350]] },
    { time: '12:50', meal: 'lunch', items: [['turkey-avocado-sandwich', 260]] },
    { time: '19:00', meal: 'dinner', items: [['tofu-stir-fry', 350]] },
  ],
  9: [
    { time: '08:10', meal: 'breakfast', items: [['protein-smoothie', 400]] },
    { time: '12:30', meal: 'lunch', items: [['mediterranean-quinoa-salad', 300]] },
    { time: '19:15', meal: 'dinner', name: 'Miso salmon grain bowl', image: '/images/salmon-bowl.jpg', scan: true, items: BOWL_SALMON },
  ],
  10: [
    { time: '08:20', meal: 'breakfast', items: [['oatmeal-pb-banana', 320]] },
    { time: '12:40', meal: 'lunch', name: 'Margherita pizza with side salad', items: [['margherita-pizza', 240], ['salad-greens', 85], ['olive-oil', 7]] },
    { time: '19:05', meal: 'dinner', items: [['chicken-caesar-salad', 340]] },
  ],
  11: [
    { time: '08:15', meal: 'breakfast', name: 'Berry yogurt bowl', image: '/images/berry-bowl.jpg', scan: true, items: BOWL_BERRY },
    { time: '12:25', meal: 'lunch', items: [['turkey-avocado-sandwich', 260]] },
    { time: '19:00', meal: 'dinner', name: 'Lentil soup with side salad', items: [['lentil-soup', 350], ['salad-greens', 85], ['olive-oil', 7]] },
  ],
  12: [
    { time: '08:05', meal: 'breakfast', name: 'Avocado toast with egg', image: '/images/avocado-toast.jpg', scan: true, items: [['avocado-toast', 220]] },
    { time: '12:35', meal: 'lunch', name: 'Tofu stir-fry with brown rice', items: [['tofu-stir-fry', 300], ['brown-rice', 150]] },
    { time: '19:10', meal: 'dinner', name: 'Salmon avocado roll with edamame', items: [['salmon-avocado-roll', 200], ['edamame', 80]] },
  ],
  13: [
    { time: '08:20', meal: 'breakfast', name: 'Greek yogurt with berries', items: [['greek-yogurt', 170], ['blueberries', 80], ['strawberries', 80]] },
    { time: '12:30', meal: 'lunch', name: 'Lemon herb chicken grain bowl', image: '/images/chicken-bowl.jpg', scan: true, items: BOWL_CHICKEN },
    { time: '19:00', meal: 'dinner', name: 'Miso salmon grain bowl', image: '/images/salmon-bowl.jpg', scan: true, items: BOWL_SALMON },
  ],
};

const WATER_PLAN: Record<number, [string, number][]> = {
  0: [
    ['07:30', 500],
    ['10:00', 350],
    ['12:15', 500],
    ['14:30', 473],
    ['16:45', 237],
  ],
  1: [
    ['07:20', 500],
    ['09:30', 350],
    ['12:00', 500],
    ['14:00', 473],
    ['16:30', 473],
    ['19:30', 473],
  ],
  2: [
    ['07:45', 473],
    ['10:15', 350],
    ['12:30', 500],
    ['15:00', 473],
    ['18:00', 473],
  ],
  3: [
    ['07:30', 500],
    ['11:00', 350],
    ['13:00', 473],
    ['16:00', 473],
    ['20:00', 350],
  ],
  4: [
    ['08:00', 350],
    ['10:30', 350],
    ['12:30', 500],
    ['15:00', 350],
    ['18:30', 473],
    ['20:30', 236],
  ],
  5: [
    ['10:00', 600],
    ['14:00', 600],
  ],
  6: [
    ['07:30', 500],
    ['10:00', 350],
    ['12:00', 500],
    ['15:00', 473],
    ['18:00', 473],
    ['20:00', 350],
  ],
  7: [
    ['07:45', 473],
    ['10:30', 350],
    ['12:30', 500],
    ['15:30', 350],
    ['18:30', 473],
    ['20:30', 473],
  ],
  8: [
    ['07:30', 350],
    ['10:00', 350],
    ['12:30', 473],
    ['15:00', 350],
    ['19:00', 473],
  ],
  9: [
    ['08:00', 500],
    ['11:00', 350],
    ['13:00', 500],
    ['16:00', 473],
    ['19:30', 473],
  ],
  10: [
    ['07:30', 350],
    ['10:30', 473],
    ['12:30', 350],
    ['15:30', 473],
    ['18:30', 350],
    ['20:30', 350],
  ],
  11: [
    ['07:45', 500],
    ['10:15', 350],
    ['12:45', 473],
    ['15:15', 350],
    ['18:15', 473],
    ['20:15', 350],
  ],
  12: [
    ['07:30', 350],
    ['10:00', 500],
    ['12:30', 350],
    ['15:30', 473],
    ['18:30', 350],
    ['20:30', 473],
  ],
  13: [
    ['08:00', 473],
    ['10:30', 473],
    ['13:00', 500],
    ['16:00', 350],
    ['19:00', 473],
  ],
};

function planToEntry(plan: PlanItem, day: number, index: number): FoodEntry {
  const consumedAt = isoAt(day, plan.time);
  const items: FoodItem[] = plan.items.map(([seedId, grams]) => {
    const seed = FOOD_BY_ID[seedId];
    return seedItem(seedId, grams ?? seed.serving_grams, 0.88);
  });
  const firstSeed = FOOD_BY_ID[plan.items[0][0]];
  const singleComposite = items.length === 1 && (firstSeed.category === 'Meals' || firstSeed.category === 'Drinks');
  const isScan = plan.scan ?? (Boolean(plan.image) || singleComposite);
  const estimated = Boolean(isScan || singleComposite);
  const foodName = plan.name ?? (items.length === 1 ? items[0].name : items.map((i) => i.name).join(' with '));
  const image = plan.image ?? (items.length === 1 ? firstSeed.image ?? null : null);
  const nutrients = sumItemsNutrition(items);
  return {
    id: `demo-entry-${dateKeyOf(consumedAt)}-${plan.meal}-${slug(foodName)}-${index}`,
    food_name: foodName,
    meal_type: plan.meal,
    image_url: image,
    image_display_url: image,
    serving_size: 1,
    serving_unit: items.length > 1 ? 'plate' : 'serving',
    quantity: 1,
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbohydrates: nutrients.carbohydrates,
    fat: nutrients.fat,
    fiber: nutrients.fiber,
    sugar: nutrients.sugar,
    sodium: nutrients.sodium,
    saturated_fat: nutrients.saturated_fat,
    unsaturated_fat: nutrients.unsaturated_fat,
    cholesterol: nutrients.cholesterol,
    potassium: nutrients.potassium,
    calcium: nutrients.calcium,
    iron: nutrients.iron,
    vitamin_a: nutrients.vitamin_a,
    vitamin_c: nutrients.vitamin_c,
    vitamin_d: nutrients.vitamin_d,
    vitamin_b12: nutrients.vitamin_b12,
    source: estimated ? 'scan' : 'manual',
    confidence: estimated ? round1(0.86 + ((day + index) % 4) * 0.025) : null,
    ai_estimated: estimated,
    notes: null,
    consumed_at: consumedAt,
    created_at: consumedAt,
    ingredients: items,
  };
}

function savedFoodFromSeed(seedId: string, favorite: boolean): SavedFood {
  const seed = FOOD_BY_ID[seedId];
  const per = optionNutrition(seedOption(seed), seed.serving_grams);
  return {
    id: `demo-saved-${seed.id}`,
    name: seed.name,
    brand: seed.brand ?? null,
    serving_size: 1,
    serving_unit: seed.serving_label,
    serving_grams: seed.serving_grams,
    calories: per.calories,
    protein: per.protein,
    carbohydrates: per.carbohydrates,
    fat: per.fat,
    fiber: per.fiber,
    sugar: per.sugar,
    sodium: per.sodium,
    is_favorite: favorite,
    created_at: new Date().toISOString(),
  };
}

function savedMealFromPlan(id: string, name: string, description: string, itemsPlan: [string, number][]): SavedMeal {
  const items = itemsPlan.map(([seedId, grams]) => seedItem(seedId, grams, 0.9));
  const n = sumItemsNutrition(items);
  return {
    id,
    name,
    description,
    items,
    total_calories: n.calories,
    total_protein: n.protein,
    total_carbs: n.carbohydrates,
    total_fat: n.fat,
    created_at: new Date().toISOString(),
  };
}

export function createDemoStore(): DemoStore {
  const now = new Date().toISOString();
  const profile: Profile = {
    id: DEMO_PROFILE_ID,
    email: 'maya@fare.demo',
    name: 'Maya Chen',
    avatar_url: null,
    age: 29,
    height_cm: 166,
    weight_kg: 64,
    biological_sex: 'female',
    activity_level: 'moderately_active',
    primary_goal: 'healthy_eating',
    dietary_preferences: [],
    allergies: ['shellfish'],
    other_dietary: '',
    other_allergies: '',
    units: 'imperial',
    timezone: 'America/New_York',
    theme: 'system',
    onboarding_completed: true,
    created_at: now,
    updated_at: now,
  };

  const goals: NutritionGoals = {
    user_id: DEMO_PROFILE_ID,
    calorie_target: 2000,
    protein_target: 100,
    carbs_target: 240,
    fat_target: 70,
    fiber_target: 30,
    water_target_ml: 2400,
    track_calories: true,
    track_protein: true,
    track_carbs: true,
    track_fat: true,
    track_fiber: true,
    track_water: true,
    created_at: now,
    updated_at: now,
  };

  const entries: FoodEntry[] = [];
  for (let day = 0; day <= 13; day += 1) {
    const plan = DAY_PLANS[day];
    if (!plan) continue;
    plan.forEach((p, index) => entries.push(planToEntry(p, day, index)));
  }
  entries.sort((a, b) => (a.consumed_at < b.consumed_at ? 1 : -1));

  const water: WaterEntry[] = [];
  for (let day = 0; day <= 13; day += 1) {
    const slots = WATER_PLAN[day] ?? [];
    slots.forEach(([time, ml], index) => {
      const at = isoAt(day, time);
      water.push({
        id: `demo-water-${dateKeyOf(at)}-${index}`,
        amount_ml: ml,
        consumed_at: at,
        created_at: at,
      });
    });
  }
  water.sort((a, b) => (a.consumed_at < b.consumed_at ? 1 : -1));

  const savedFoods: SavedFood[] = [
    savedFoodFromSeed('greek-yogurt', true),
    savedFoodFromSeed('egg', true),
    savedFoodFromSeed('almond-butter', true),
    savedFoodFromSeed('oats', true),
    savedFoodFromSeed('chicken-breast', false),
    savedFoodFromSeed('salmon', false),
    savedFoodFromSeed('banana', false),
    {
      id: 'demo-saved-latte',
      name: 'Maya’s oat milk latte',
      brand: 'Home bar',
      serving_size: 1,
      serving_unit: '12 oz drink',
      serving_grams: 350,
      calories: 128,
      protein: 5,
      carbohydrates: 12,
      fat: 6,
      fiber: 0.5,
      sugar: 9,
      sodium: 95,
      is_favorite: true,
      created_at: now,
    },
  ];

  const savedMeals: SavedMeal[] = [
    savedMealFromPlan('demo-meal-salmon', 'Miso salmon bowl', 'Salmon, brown rice, edamame, avocado and crunchy vegetables.', BOWL_SALMON.map(([id, g]) => [id, g as number])),
    savedMealFromPlan('demo-meal-berry', 'Berry yogurt bowl', 'Greek yogurt, granola, berries and chia seeds.', BOWL_BERRY.map(([id, g]) => [id, g as number])),
    savedMealFromPlan('demo-meal-chicken', 'Lemon herb chicken bowl', 'Grilled chicken, brown rice, broccoli, hummus and greens.', BOWL_CHICKEN.map(([id, g]) => [id, g as number])),
  ];

  return { profile, goals, entries, water, savedFoods, savedMeals, messages: [] };
}

export function loadDemoStore(): DemoStore {
  if (typeof window === 'undefined') return createDemoStore();
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createDemoStore();
    const parsed = JSON.parse(raw) as Partial<DemoStore>;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.entries) || !parsed.goals) {
      return createDemoStore();
    }
    return {
      profile: parsed.profile,
      goals: parsed.goals,
      entries: parsed.entries,
      water: Array.isArray(parsed.water) ? parsed.water : [],
      savedFoods: Array.isArray(parsed.savedFoods) ? parsed.savedFoods : [],
      savedMeals: Array.isArray(parsed.savedMeals) ? parsed.savedMeals : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return createDemoStore();
  }
}

export function saveDemoStore(store: DemoStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // If storage is full (for example with many photos), drop inline data-URL photos and retry once.
    try {
      const trimmed: DemoStore = {
        ...store,
        entries: store.entries.map((e) =>
          e.image_url && e.image_url.startsWith('data:') ? { ...e, image_url: null, image_display_url: null } : e,
        ),
      };
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // The in-memory session still works even if localStorage is unavailable.
    }
  }
}

export function hasDemoStore(): boolean {
  if (typeof window === 'undefined') return false;
  if (!window.localStorage.getItem(DEMO_ACTIVE_KEY)) return false;
  return Boolean(window.localStorage.getItem(DEMO_STORAGE_KEY));
}
