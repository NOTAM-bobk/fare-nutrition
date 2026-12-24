import type {
  ChatMessage,
  FoodEntry,
  FoodItem,
  Nutrition,
  NutritionGoals,
  Profile,
  SavedFood,
  SavedMeal,
  WaterEntry,
  NewEntryInput,
} from '@/types';
import { EMPTY_NUTRITION } from '@/types';
import { NUTRIENT_KEYS, defaultGoalValues, type GoalValues } from './nutrition';
import { dataUrlToBlob } from './images';
import { requireSupabase } from './supabase';
import { round1, uid } from './utils';

const BUCKET = 'meal-photos';
const SIGNED_URL_TTL = 60 * 60 * 24; // 24 hours

export interface CloudData {
  profile: Profile;
  goals: NutritionGoals;
  entries: FoodEntry[];
  water: WaterEntry[];
  savedFoods: SavedFood[];
  savedMeals: SavedMeal[];
  messages: ChatMessage[];
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function nutritionRow(n: Partial<Nutrition>): Nutrition {
  const out = { ...EMPTY_NUTRITION };
  for (const key of NUTRIENT_KEYS) out[key] = round1(Math.max(0, num(n[key], 0)));
  return out;
}

function nutritionFromRow(row: Record<string, unknown>): Nutrition {
  const out = { ...EMPTY_NUTRITION };
  for (const key of NUTRIENT_KEYS) out[key] = num(row[key], 0);
  return out;
}

function fallbackProfile(userId: string, email: string, nameHint?: string): Profile {
  const now = new Date().toISOString();
  return {
    id: userId,
    email,
    name: nameHint || email.split('@')[0] || 'Friend',
    avatar_url: null,
    age: null,
    height_cm: null,
    weight_kg: null,
    biological_sex: null,
    activity_level: null,
    primary_goal: null,
    dietary_preferences: [],
    allergies: [],
    other_dietary: '',
    other_allergies: '',
    units: 'imperial',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
    theme: 'system',
    onboarding_completed: false,
    created_at: now,
    updated_at: now,
  };
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    name: String(row.name ?? ''),
    avatar_url: (row.avatar_url as string | null) ?? null,
    age: numOrNull(row.age),
    height_cm: numOrNull(row.height_cm),
    weight_kg: numOrNull(row.weight_kg),
    biological_sex: (row.biological_sex as Profile['biological_sex']) ?? null,
    activity_level: (row.activity_level as Profile['activity_level']) ?? null,
    primary_goal: (row.primary_goal as Profile['primary_goal']) ?? null,
    dietary_preferences: Array.isArray(row.dietary_preferences) ? (row.dietary_preferences as string[]) : [],
    allergies: Array.isArray(row.allergies) ? (row.allergies as string[]) : [],
    other_dietary: String(row.other_dietary ?? ''),
    other_allergies: String(row.other_allergies ?? ''),
    units: row.units === 'metric' ? 'metric' : 'imperial',
    timezone: String(row.timezone ?? 'America/New_York'),
    theme: row.theme === 'dark' || row.theme === 'light' ? row.theme : 'system',
    onboarding_completed: Boolean(row.onboarding_completed),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapGoals(row: Record<string, unknown>): NutritionGoals {
  return {
    user_id: String(row.user_id),
    calorie_target: numOrNull(row.calorie_target),
    protein_target: num(row.protein_target, 100),
    carbs_target: num(row.carbs_target, 250),
    fat_target: num(row.fat_target, 70),
    fiber_target: num(row.fiber_target, 28),
    water_target_ml: num(row.water_target_ml, 2400),
    track_calories: row.track_calories !== false,
    track_protein: row.track_protein !== false,
    track_carbs: row.track_carbs !== false,
    track_fat: row.track_fat !== false,
    track_fiber: row.track_fiber !== false,
    track_water: row.track_water !== false,
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapIngredient(row: Record<string, unknown>): FoodItem {
  return {
    id: String(row.id ?? uid('item-')),
    name: String(row.name ?? 'Ingredient'),
    grams: num(row.grams, 0),
    confidence: numOrNull(row.confidence),
    nutrition: nutritionFromRow(row),
    is_estimated: false,
  };
}

function mapItem(raw: unknown): FoodItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const nRaw = (r.nutrition && typeof r.nutrition === 'object' ? r.nutrition : {}) as Record<string, unknown>;
  return {
    id: String(r.id ?? uid('item-')),
    name: String(r.name ?? 'Food'),
    grams: num(r.grams, 0),
    confidence: numOrNull(r.confidence),
    nutrition: nutritionFromRow(nRaw),
    is_estimated: Boolean(r.is_estimated),
  };
}

function mapEntry(row: Record<string, unknown>): FoodEntry {
  const rawIngredients = Array.isArray(row.ingredients) ? row.ingredients : [];
  return {
    id: String(row.id),
    user_id: String(row.user_id ?? ''),
    food_name: String(row.food_name ?? 'Meal'),
    meal_type: (row.meal_type as FoodEntry['meal_type']) ?? 'snack',
    image_url: (row.image_url as string | null) ?? null,
    image_display_url: undefined,
    serving_size: num(row.serving_size, 1),
    serving_unit: String(row.serving_unit ?? 'serving'),
    quantity: num(row.quantity, 1),
    ...nutritionFromRow(row),
    source: (row.source as FoodEntry['source']) ?? 'manual',
    confidence: numOrNull(row.confidence),
    ai_estimated: Boolean(row.ai_estimated),
    notes: (row.notes as string | null) ?? null,
    consumed_at: String(row.consumed_at ?? new Date().toISOString()),
    created_at: String(row.created_at ?? new Date().toISOString()),
    ingredients: rawIngredients
      .map((i) => mapIngredient((i ?? {}) as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function mapWater(row: Record<string, unknown>): WaterEntry {
  return {
    id: String(row.id),
    amount_ml: num(row.amount_ml, 0),
    consumed_at: String(row.consumed_at),
    created_at: String(row.created_at),
  };
}

function mapSavedFood(row: Record<string, unknown>): SavedFood {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    brand: (row.brand as string | null) ?? null,
    serving_size: num(row.serving_size, 1),
    serving_unit: String(row.serving_unit ?? 'serving'),
    serving_grams: numOrNull(row.serving_grams),
    calories: num(row.calories, 0),
    protein: num(row.protein, 0),
    carbohydrates: num(row.carbohydrates, 0),
    fat: num(row.fat, 0),
    fiber: num(row.fiber, 0),
    sugar: num(row.sugar, 0),
    sodium: num(row.sodium, 0),
    is_favorite: Boolean(row.is_favorite),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapSavedMeal(row: Record<string, unknown>): SavedMeal {
  const rawItems = Array.isArray(row.items) ? row.items : [];
  return {
    id: String(row.id),
    name: String(row.name ?? 'Saved meal'),
    description: (row.description as string | null) ?? null,
    items: rawItems.map(mapItem).filter((i): i is FoodItem => Boolean(i)),
    total_calories: num(row.total_calories, 0),
    total_protein: num(row.total_protein, 0),
    total_carbs: num(row.total_carbs, 0),
    total_fat: num(row.total_fat, 0),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    role: row.role === 'user' ? 'user' : 'assistant',
    content: String(row.content ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

async function resolveEntryImages(entries: FoodEntry[]): Promise<FoodEntry[]> {
  const client = requireSupabase();
  const paths = Array.from(
    new Set(
      entries
        .map((e) => e.image_url)
        .filter((url): url is string => Boolean(url && url.startsWith('storage:')))
        .map((url) => url.slice('storage:'.length)),
    ),
  );
  if (paths.length === 0) {
    return entries.map((e) => ({
      ...e,
      image_display_url: e.image_url && !e.image_url.startsWith('storage:') ? e.image_url : null,
    }));
  }
  const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
  const map = new Map<string, string>();
  if (!error && Array.isArray(data)) {
    for (const item of data) {
      const path = (item as { path?: string }).path;
      const signedUrl = (item as { signedUrl?: string }).signedUrl;
      if (path && signedUrl) map.set(path, signedUrl);
    }
  }
  return entries.map((e) => {
    if (!e.image_url) return { ...e, image_display_url: null };
    if (e.image_url.startsWith('storage:')) {
      return { ...e, image_display_url: map.get(e.image_url.slice('storage:'.length)) ?? null };
    }
    return { ...e, image_display_url: e.image_url };
  });
}

export async function fetchCloudData(userId: string, email: string, nameHint?: string): Promise<CloudData> {
  const client = requireSupabase();
  const [profileRes, goalsRes, entriesRes, waterRes, savedFoodsRes, savedMealsRes, messagesRes] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('nutrition_goals').select('*').eq('user_id', userId).maybeSingle(),
    client
      .from('food_entries')
      .select('*, ingredients:food_ingredients(*)')
      .eq('user_id', userId)
      .order('consumed_at', { ascending: false })
      .limit(500),
    client.from('water_entries').select('*').eq('user_id', userId).order('consumed_at', { ascending: false }).limit(800),
    client.from('saved_foods').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    client.from('saved_meals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    client.from('chat_messages').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(80),
  ]);

  if (entriesRes.error) throw new Error(`We could not load your meals: ${entriesRes.error.message}`);
  if (waterRes.error) throw new Error(`We could not load your hydration log: ${waterRes.error.message}`);

  // Bootstrap a missing profile or goals row (for example, if the auth trigger was delayed).
  let profile: Profile;
  if (profileRes.error && profileRes.error.code !== 'PGRST116') {
    throw new Error(`We could not load your profile: ${profileRes.error.message}`);
  }
  if (!profileRes.data) {
    const base = fallbackProfile(userId, email, nameHint);
    const { data, error } = await client
      .from('profiles')
      .upsert({ id: base.id, email: base.email, name: base.name })
      .select('*')
      .single();
    if (error) throw new Error(`We could not create your profile: ${error.message}`);
    profile = mapProfile(data as Record<string, unknown>);
  } else {
    profile = mapProfile(profileRes.data as Record<string, unknown>);
  }

  let goals: NutritionGoals;
  if (!goalsRes.data) {
    const { data, error } = await client
      .from('nutrition_goals')
      .upsert({
        user_id: userId,
        ...defaultGoalValues(),
      })
      .select('*')
      .single();
    if (error) throw new Error(`We could not create your goals: ${error.message}`);
    goals = mapGoals(data as Record<string, unknown>);
  } else {
    goals = mapGoals(goalsRes.data as Record<string, unknown>);
  }

  const rawEntries = ((entriesRes.data ?? []) as Record<string, unknown>[]).map(mapEntry);
  const entries = await resolveEntryImages(rawEntries);
  const water = ((waterRes.data ?? []) as Record<string, unknown>[]).map(mapWater);
  const savedFoods = savedFoodsRes.error ? [] : ((savedFoodsRes.data ?? []) as Record<string, unknown>[]).map(mapSavedFood);
  const savedMeals = savedMealsRes.error ? [] : ((savedMealsRes.data ?? []) as Record<string, unknown>[]).map(mapSavedMeal);
  const messages = messagesRes.error
    ? []
    : ((messagesRes.data ?? []) as Record<string, unknown>[]).map(mapMessage).reverse();

  return { profile, goals, entries, water, savedFoods, savedMeals, messages };
}

export async function uploadMealPhoto(userId: string, dataUrl: string): Promise<{ stored: string; display: string | null }> {
  const client = requireSupabase();
  const path = `${userId}/${uid()}.jpg`;
  const blob = dataUrlToBlob(dataUrl);
  const { error } = await client.storage.from(BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw new Error(`Photo upload failed: ${error.message}`);
  const signed = await client.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL);
  return { stored: `storage:${path}`, display: signed.data?.signedUrl ?? null };
}

export async function createEntryCloud(userId: string, input: NewEntryInput): Promise<FoodEntry> {
  const client = requireSupabase();
  let storedImage = input.image_url ?? null;
  let displayImage = input.image_url ?? null;
  if (input.image_data_url) {
    const uploaded = await uploadMealPhoto(userId, input.image_data_url);
    storedImage = uploaded.stored;
    displayImage = uploaded.display;
  }
  const n = nutritionRow(input.nutrients);
  const { data, error } = await client
    .from('food_entries')
    .insert({
      user_id: userId,
      food_name: input.food_name,
      meal_type: input.meal_type,
      image_url: storedImage,
      serving_size: input.serving_size,
      serving_unit: input.serving_unit,
      quantity: input.quantity,
      ...n,
      source: input.source,
      confidence: input.confidence ?? null,
      ai_estimated: input.ai_estimated ?? false,
      notes: input.notes ?? null,
      consumed_at: input.consumed_at,
    })
    .select('*')
    .single();
  if (error) throw new Error(`We could not save that meal: ${error.message}`);

  const entry = mapEntry({ ...(data as Record<string, unknown>), ingredients: [] });
  const ingredients = input.ingredients ?? [];
  if (ingredients.length > 0) {
    const { error: ingError } = await client.from('food_ingredients').insert(
      ingredients.map((item) => ({
        food_entry_id: entry.id,
        user_id: userId,
        name: item.name,
        grams: round1(item.grams),
        ...nutritionRow(item.nutrition),
        confidence: item.confidence ?? null,
      })),
    );
    if (ingError) {
      console.warn('Meal saved, but ingredients could not be stored:', ingError.message);
    }
  }
  return {
    ...entry,
    image_url: storedImage,
    image_display_url: displayImage,
    ingredients,
  };
}

export async function updateEntryCloud(userId: string, entry: FoodEntry): Promise<FoodEntry> {
  const client = requireSupabase();
  const n = nutritionRow(entry);
  const { data, error } = await client
    .from('food_entries')
    .update({
      food_name: entry.food_name,
      meal_type: entry.meal_type,
      image_url: entry.image_url,
      serving_size: entry.serving_size,
      serving_unit: entry.serving_unit,
      quantity: entry.quantity,
      ...n,
      source: entry.source,
      confidence: entry.confidence,
      ai_estimated: entry.ai_estimated,
      notes: entry.notes,
      consumed_at: entry.consumed_at,
    })
    .eq('id', entry.id)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (error) throw new Error(`We could not update that meal: ${error.message}`);

  // Replace ingredient rows when they are provided.
  if (Array.isArray(entry.ingredients)) {
    const { error: delError } = await client.from('food_ingredients').delete().eq('food_entry_id', entry.id).eq('user_id', userId);
    if (delError) console.warn('Could not clear old ingredients:', delError.message);
    if (entry.ingredients.length > 0) {
      const { error: insError } = await client.from('food_ingredients').insert(
        entry.ingredients.map((item) => ({
          food_entry_id: entry.id,
          user_id: userId,
          name: item.name,
          grams: round1(item.grams),
          ...nutritionRow(item.nutrition),
          confidence: item.confidence ?? null,
        })),
      );
      if (insError) console.warn('Could not store ingredients:', insError.message);
    }
  }
  return {
    ...mapEntry({ ...(data as Record<string, unknown>), ingredients: [] }),
    image_display_url: entry.image_display_url ?? (entry.image_url && !entry.image_url.startsWith('storage:') ? entry.image_url : null),
    ingredients: entry.ingredients ?? [],
  };
}

export async function deleteEntryCloud(userId: string, entry: FoodEntry): Promise<void> {
  const client = requireSupabase();
  if (entry.image_url?.startsWith('storage:')) {
    await client.storage.from(BUCKET).remove([entry.image_url.slice('storage:'.length)]);
  }
  const { error } = await client.from('food_entries').delete().eq('id', entry.id).eq('user_id', userId);
  if (error) throw new Error(`We could not delete that meal: ${error.message}`);
}

export async function addWaterCloud(userId: string, amountMl: number, consumedAt: string): Promise<WaterEntry> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('water_entries')
    .insert({ user_id: userId, amount_ml: round1(amountMl), consumed_at: consumedAt })
    .select('*')
    .single();
  if (error) throw new Error(`We could not log that water: ${error.message}`);
  return mapWater(data as Record<string, unknown>);
}

export async function deleteWaterCloud(userId: string, id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('water_entries').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(`We could not remove that water entry: ${error.message}`);
}

const PROFILE_COLUMNS = new Set([
  'name',
  'avatar_url',
  'age',
  'height_cm',
  'weight_kg',
  'biological_sex',
  'activity_level',
  'primary_goal',
  'dietary_preferences',
  'allergies',
  'other_dietary',
  'other_allergies',
  'units',
  'timezone',
  'theme',
  'onboarding_completed',
]);

export async function updateProfileCloud(userId: string, patch: Partial<Profile>): Promise<Profile> {
  const client = requireSupabase();
  const clean: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const [key, value] of Object.entries(patch)) {
    if (PROFILE_COLUMNS.has(key)) clean[key] = value;
  }
  const { data, error } = await client.from('profiles').update(clean).eq('id', userId).select('*').single();
  if (error) throw new Error(`We could not save your profile: ${error.message}`);
  return mapProfile(data as Record<string, unknown>);
}

export async function saveGoalsCloud(userId: string, values: GoalValues): Promise<NutritionGoals> {
  const client = requireSupabase();
  const clean: GoalValues = {
    calorie_target: values.calorie_target == null ? null : round1(values.calorie_target),
    protein_target: round1(values.protein_target),
    carbs_target: round1(values.carbs_target),
    fat_target: round1(values.fat_target),
    fiber_target: round1(values.fiber_target),
    water_target_ml: round1(values.water_target_ml),
    track_calories: values.track_calories,
    track_protein: values.track_protein,
    track_carbs: values.track_carbs,
    track_fat: values.track_fat,
    track_fiber: values.track_fiber,
    track_water: values.track_water,
  };
  const { data, error } = await client
    .from('nutrition_goals')
    .upsert({ user_id: userId, ...clean, updated_at: new Date().toISOString() })
    .select('*')
    .single();
  if (error) throw new Error(`We could not save your goals: ${error.message}`);
  return mapGoals(data as Record<string, unknown>);
}

export async function addSavedFoodCloud(
  userId: string,
  food: Omit<SavedFood, 'id' | 'created_at' | 'user_id'>,
): Promise<SavedFood> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('saved_foods')
    .insert({
      user_id: userId,
      name: food.name,
      brand: food.brand,
      serving_size: food.serving_size,
      serving_unit: food.serving_unit,
      serving_grams: food.serving_grams,
      calories: food.calories,
      protein: food.protein,
      carbohydrates: food.carbohydrates,
      fat: food.fat,
      fiber: food.fiber,
      sugar: food.sugar,
      sodium: food.sodium,
      is_favorite: food.is_favorite,
    })
    .select('*')
    .single();
  if (error) throw new Error(`We could not save that food: ${error.message}`);
  return mapSavedFood(data as Record<string, unknown>);
}

export async function updateSavedFoodCloud(
  userId: string,
  id: string,
  patch: Partial<Pick<SavedFood, 'is_favorite' | 'name' | 'brand'>>,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('saved_foods').update(patch).eq('id', id).eq('user_id', userId);
  if (error) throw new Error(`We could not update that saved food: ${error.message}`);
}

export async function deleteSavedFoodCloud(userId: string, id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('saved_foods').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(`We could not remove that saved food: ${error.message}`);
}

export async function addSavedMealCloud(
  userId: string,
  name: string,
  description: string | null,
  items: FoodItem[],
): Promise<SavedMeal> {
  const client = requireSupabase();
  const totals = items.reduce(
    (acc, item) => {
      acc.calories += num(item.nutrition.calories);
      acc.protein += num(item.nutrition.protein);
      acc.carbs += num(item.nutrition.carbohydrates);
      acc.fat += num(item.nutrition.fat);
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const { data, error } = await client
    .from('saved_meals')
    .insert({
      user_id: userId,
      name,
      description,
      items,
      total_calories: round1(totals.calories),
      total_protein: round1(totals.protein),
      total_carbs: round1(totals.carbs),
      total_fat: round1(totals.fat),
    })
    .select('*')
    .single();
  if (error) throw new Error(`We could not save that meal: ${error.message}`);
  return mapSavedMeal(data as Record<string, unknown>);
}

export async function deleteSavedMealCloud(userId: string, id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('saved_meals').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(`We could not remove that saved meal: ${error.message}`);
}

export async function addChatMessageCloud(userId: string, role: 'user' | 'assistant', content: string): Promise<ChatMessage> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('chat_messages')
    .insert({ user_id: userId, role, content })
    .select('*')
    .single();
  if (error) throw new Error(`We could not save that message: ${error.message}`);
  return mapMessage(data as Record<string, unknown>);
}

export async function clearChatCloud(userId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('chat_messages').delete().eq('user_id', userId);
  if (error) throw new Error(`We could not clear the chat: ${error.message}`);
}

export async function removeAllPhotosCloud(userId: string): Promise<void> {
  const client = requireSupabase();
  const { data: files } = await client.storage.from(BUCKET).list(userId, { limit: 1000 });
  if (files && files.length > 0) {
    await client.storage.from(BUCKET).remove(files.map((f) => `${userId}/${f.name}`));
  }
  await client.from('food_entries').update({ image_url: null }).eq('user_id', userId).like('image_url', 'storage:%');
}

export async function deleteAllFoodHistoryCloud(userId: string): Promise<void> {
  const client = requireSupabase();
  await removeAllPhotosCloud(userId);
  const { error: e1 } = await client.from('food_entries').delete().eq('user_id', userId);
  if (e1) throw new Error(`We could not delete your food history: ${e1.message}`);
  const { error: e2 } = await client.from('water_entries').delete().eq('user_id', userId);
  if (e2) throw new Error(`We could not delete your hydration history: ${e2.message}`);
}

export async function deleteAccountCloud(userId: string): Promise<void> {
  const client = requireSupabase();
  await removeAllPhotosCloud(userId);
  const { error } = await client.rpc('delete_my_account');
  if (error) throw new Error(`We could not delete your account: ${error.message}`);
  await client.auth.signOut();
}
