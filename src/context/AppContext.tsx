import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type {
  AppMode,
  ChatMessage,
  FoodEntry,
  FoodItem,
  NewEntryInput,
  NutritionGoals,
  OnboardingInput,
  Profile,
  SavedFood,
  SavedMeal,
  WaterEntry,
} from '@/types';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  addChatMessageCloud,
  addSavedFoodCloud,
  addSavedMealCloud,
  addWaterCloud,
  clearChatCloud,
  createEntryCloud,
  deleteAccountCloud,
  deleteAllFoodHistoryCloud,
  deleteEntryCloud,
  deleteSavedFoodCloud,
  deleteSavedMealCloud,
  deleteWaterCloud,
  fetchCloudData,
  removeAllPhotosCloud,
  saveGoalsCloud,
  updateEntryCloud,
  updateProfileCloud,
  updateSavedFoodCloud,
} from '@/lib/cloud';
import {
  DEMO_ACTIVE_KEY,
  DEMO_PROFILE_ID,
  DEMO_STORAGE_KEY,
  loadDemoStore,
  saveDemoStore,
  type DemoStore,
} from '@/lib/demoData';
import { defaultGoalValues, sumEntries, sumNutrition, type GoalValues } from '@/lib/nutrition';
import { localAssistantAnswer, toCompactContext, type AssistantContext } from '@/lib/assistant';
import {
  addDaysKey,
  dateKeyOf,
  lastNDates,
  round1,
  safeError,
  todayKey,
  uid,
} from '@/lib/utils';

export interface ToastState {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AuthResult {
  error?: string;
  needsConfirmation?: boolean;
}

interface AppContextValue {
  ready: boolean;
  dataReady: boolean;
  mode: AppMode | null;
  cloudAvailable: boolean;
  user: { id: string; email: string } | null;
  profile: Profile | null;
  goals: NutritionGoals | null;
  entries: FoodEntry[];
  water: WaterEntry[];
  savedFoods: SavedFood[];
  savedMeals: SavedMeal[];
  messages: ChatMessage[];
  loadError: string | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastState['tone']) => void;
  dismissToast: () => void;
  retryLoad: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  enterDemo: () => void;
  completeOnboarding: (input: OnboardingInput) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  updateGoals: (values: GoalValues) => Promise<void>;
  addEntry: (input: NewEntryInput) => Promise<FoodEntry>;
  updateEntry: (entry: FoodEntry) => Promise<FoodEntry>;
  deleteEntry: (id: string) => Promise<void>;
  addWater: (amountMl: number, consumedAt?: string) => Promise<void>;
  deleteWater: (id: string) => Promise<void>;
  addSavedFood: (food: Omit<SavedFood, 'id' | 'created_at'>) => Promise<SavedFood>;
  toggleFavoriteFood: (id: string) => Promise<void>;
  deleteSavedFood: (id: string) => Promise<void>;
  addSavedMeal: (name: string, items: FoodItem[], description?: string | null) => Promise<SavedMeal>;
  deleteSavedMeal: (id: string) => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
  clearChat: () => Promise<void>;
  deleteFoodHistory: () => Promise<void>;
  deleteMealPhotos: () => Promise<number>;
  deleteAccount: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function pickGoalValues(source: Partial<NutritionGoals> | null | undefined): GoalValues {
  const base = defaultGoalValues();
  if (!source) return base;
  return {
    calorie_target: source.calorie_target === undefined ? base.calorie_target : source.calorie_target,
    protein_target: source.protein_target ?? base.protein_target,
    carbs_target: source.carbs_target ?? base.carbs_target,
    fat_target: source.fat_target ?? base.fat_target,
    fiber_target: source.fiber_target ?? base.fiber_target,
    water_target_ml: source.water_target_ml ?? base.water_target_ml,
    track_calories: source.track_calories ?? base.track_calories,
    track_protein: source.track_protein ?? base.track_protein,
    track_carbs: source.track_carbs ?? base.track_carbs,
    track_fat: source.track_fat ?? base.track_fat,
    track_fiber: source.track_fiber ?? base.track_fiber,
    track_water: source.track_water ?? base.track_water,
  };
}

function goalValuesOf(goals: NutritionGoals | null): GoalValues {
  return pickGoalValues(goals);
}

function initialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('fare-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function shouldTryServerAI() {
  return Boolean(import.meta.env.PROD) && import.meta.env.VITE_DISABLE_AI !== '1';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [mode, setMode] = useState<AppMode | null>(null);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [goals, setGoals] = useState<NutritionGoals | null>(null);
  const [entries, setEntries] = useState<FoodEntry[]>([]);
  const [water, setWater] = useState<WaterEntry[]>([]);
  const [savedFoods, setSavedFoods] = useState<SavedFood[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(initialTheme);
  const [toast, setToast] = useState<ToastState | null>(null);

  const demoStoreRef = useRef<DemoStore | null>(null);
  const loadedCloudRef = useRef<string | null>(null);
  const loadingCloudRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('fare-theme', theme);
    } catch {
      // Ignore storage failures; the theme still applies for this session.
    }
  }, [theme]);

  const showToast = (message: string, tone: ToastState['tone'] = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: uid('toast-'), message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  const dismissToast = () => setToast(null);

  const applyDemoStore = (store: DemoStore) => {
    demoStoreRef.current = store;
    setProfile(store.profile);
    setGoals(store.goals);
    setEntries(store.entries);
    setWater(store.water);
    setSavedFoods(store.savedFoods);
    setSavedMeals(store.savedMeals);
    setMessages(store.messages);
  };

  const resetGuestState = () => {
    demoStoreRef.current = null;
    loadedCloudRef.current = null;
    loadingCloudRef.current = null;
    setMode(null);
    setUser(null);
    setProfile(null);
    setGoals(null);
    setEntries([]);
    setWater([]);
    setSavedFoods([]);
    setSavedMeals([]);
    setMessages([]);
    setDataReady(false);
    setLoadError(null);
    setAuthReady(true);
  };

  const loadCloudSession = useCallback(async (session: Session, force = false) => {
    const u = session.user;
    const email = u.email ?? '';
    const metaName = (u.user_metadata?.name ?? u.user_metadata?.full_name ?? '') as string;
    if (loadingCloudRef.current === u.id) return;
    if (!force && loadedCloudRef.current === u.id) return;
    loadingCloudRef.current = u.id;
    demoStoreRef.current = null;
    setMode('cloud');
    setUser({ id: u.id, email });
    setAuthReady(true);
    setDataReady(false);
    setLoadError(null);
    try {
      const data = await fetchCloudData(u.id, email, metaName || undefined);
      loadedCloudRef.current = u.id;
      setProfile(data.profile);
      setGoals(data.goals);
      setEntries(data.entries);
      setWater(data.water);
      setSavedFoods(data.savedFoods);
      setSavedMeals(data.savedMeals);
      setMessages(data.messages);
      setDataReady(true);
    } catch (error) {
      loadedCloudRef.current = null;
      setLoadError(safeError(error, 'We could not load your nutrition data. Please try again.'));
      setDataReady(false);
    } finally {
      loadingCloudRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let demoActive = false;
    try {
      demoActive = window.localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
    } catch {
      demoActive = false;
    }

    if (demoActive) {
      const store = loadDemoStore();
      saveDemoStore(store);
      applyDemoStore(store);
      setMode('demo');
      setUser({ id: store.profile.id, email: store.profile.email });
      setAuthReady(true);
      setDataReady(true);
      return;
    }

    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        if (data.session) {
          void loadCloudSession(data.session, true);
        } else {
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') {
        if (session) window.setTimeout(() => void loadCloudSession(session), 0);
      } else if (event === 'SIGNED_OUT') {
        if (demoStoreRef.current) return;
        resetGuestState();
      }
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadCloudSession]);

  const mutateDemo = (mutator: (draft: DemoStore) => DemoStore | void) => {
    const current = demoStoreRef.current;
    if (!current) throw new Error('Demo data is not loaded. Re-enter the demo from the sign-in page.');
    const draft = structuredClone(current);
    const next = mutator(draft) ?? draft;
    saveDemoStore(next);
    applyDemoStore(next);
  };

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const enterDemo = () => {
    const store = loadDemoStore();
    try {
      window.localStorage.setItem(DEMO_ACTIVE_KEY, '1');
    } catch {
      // Continue in-memory even when storage is unavailable.
    }
    saveDemoStore(store);
    applyDemoStore(store);
    setMode('demo');
    setUser({ id: store.profile.id, email: store.profile.email });
    setDataReady(true);
    setLoadError(null);
    setAuthReady(true);
  };

  const retryLoad = async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (data.session) await loadCloudSession(data.session, true);
  };

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'Cloud accounts are not configured for this build. Explore the demo instead.' };
    try {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    } catch {
      // ignore
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { error: safeError(error, 'We could not sign you in.') };
    if (data.session) await loadCloudSession(data.session, true);
    return {};
  };

  const signUp = async (name: string, email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'Cloud accounts are not configured for this build. Explore the demo instead.' };
    try {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    } catch {
      // ignore
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name: name.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) return { error: safeError(error, 'We could not create your account.') };
    if (data.session) {
      await loadCloudSession(data.session, true);
      return {};
    }
    return { needsConfirmation: true };
  };

  const signInWithGoogle = async (): Promise<AuthResult> => {
    if (!supabase) return { error: 'Cloud accounts are not configured for this build. Explore the demo instead.' };
    try {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    } catch {
      // ignore
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) return { error: safeError(error, 'Google sign-in is not available right now.') };
    return {};
  };

  const requestPasswordReset = async (email: string): Promise<AuthResult> => {
    if (!supabase) return { error: 'Cloud accounts are not configured for this build.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return { error: safeError(error, 'We could not send a reset link.') };
    return {};
  };

  const signOut = async () => {
    if (mode === 'demo') {
      try {
        window.localStorage.removeItem(DEMO_ACTIVE_KEY);
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // ignore
      }
      resetGuestState();
      return;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    resetGuestState();
  };

  const completeOnboarding = async (input: OnboardingInput) => {
    const mergedProfilePatch: Partial<Profile> = { ...input.profile, onboarding_completed: true };
    const mergedGoals: GoalValues = { ...goalValuesOf(goals), ...pickGoalValues(input.goals) };
    if (mode === 'cloud' && user) {
      const savedProfile = await updateProfileCloud(user.id, mergedProfilePatch);
      const savedGoals = await saveGoalsCloud(user.id, mergedGoals);
      setProfile(savedProfile);
      setGoals(savedGoals);
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.profile = { ...store.profile, ...mergedProfilePatch, onboarding_completed: true, updated_at: new Date().toISOString() };
        store.goals = { ...store.goals, ...mergedGoals, updated_at: new Date().toISOString() };
      });
      return;
    }
    throw new Error('You need to be signed in to finish onboarding.');
  };

  const updateProfile = async (patch: Partial<Profile>) => {
    if (mode === 'cloud' && user) {
      const saved = await updateProfileCloud(user.id, patch);
      setProfile(saved);
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.profile = { ...store.profile, ...patch, updated_at: new Date().toISOString() };
      });
      return;
    }
    throw new Error('You need to be signed in to update your profile.');
  };

  const updateGoals = async (values: GoalValues) => {
    if (mode === 'cloud' && user) {
      const saved = await saveGoalsCloud(user.id, values);
      setGoals(saved);
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.goals = { ...store.goals, ...values, updated_at: new Date().toISOString() };
      });
      return;
    }
    throw new Error('You need to be signed in to update your goals.');
  };

  const addEntry = async (input: NewEntryInput): Promise<FoodEntry> => {
    if (mode === 'cloud' && user) {
      const created = await createEntryCloud(user.id, input);
      setEntries((prev) => [created, ...prev]);
      return created;
    }
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const image = input.image_data_url ?? input.image_url ?? null;
      const n = input.nutrients;
      const entry: FoodEntry = {
        id: uid('entry-'),
        user_id: DEMO_PROFILE_ID,
        food_name: input.food_name,
        meal_type: input.meal_type,
        image_url: image,
        image_display_url: image,
        serving_size: input.serving_size,
        serving_unit: input.serving_unit,
        quantity: input.quantity,
        calories: round1(n.calories),
        protein: round1(n.protein),
        carbohydrates: round1(n.carbohydrates),
        fat: round1(n.fat),
        fiber: round1(n.fiber),
        sugar: round1(n.sugar),
        sodium: round1(n.sodium),
        saturated_fat: round1(n.saturated_fat),
        unsaturated_fat: round1(n.unsaturated_fat),
        cholesterol: round1(n.cholesterol),
        potassium: round1(n.potassium),
        calcium: round1(n.calcium),
        iron: round1(n.iron),
        vitamin_a: round1(n.vitamin_a),
        vitamin_c: round1(n.vitamin_c),
        vitamin_d: round1(n.vitamin_d),
        vitamin_b12: round1(n.vitamin_b12),
        source: input.source,
        confidence: input.confidence ?? null,
        ai_estimated: input.ai_estimated ?? false,
        notes: input.notes ?? null,
        consumed_at: input.consumed_at,
        created_at: now,
        ingredients: input.ingredients ?? [],
      };
      mutateDemo((store) => {
        store.entries = [entry, ...store.entries];
      });
      return entry;
    }
    throw new Error('You need to be signed in to add a meal.');
  };

  const updateEntry = async (entry: FoodEntry): Promise<FoodEntry> => {
    if (mode === 'cloud' && user) {
      const saved = await updateEntryCloud(user.id, entry);
      setEntries((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
      return saved;
    }
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const clean: FoodEntry = {
        ...entry,
        calories: round1(entry.calories),
        protein: round1(entry.protein),
        carbohydrates: round1(entry.carbohydrates),
        fat: round1(entry.fat),
        fiber: round1(entry.fiber),
        created_at: entry.created_at || now,
      };
      mutateDemo((store) => {
        store.entries = store.entries.map((e) => (e.id === entry.id ? clean : e));
      });
      return clean;
    }
    throw new Error('You need to be signed in to edit a meal.');
  };

  const deleteEntry = async (id: string) => {
    if (mode === 'cloud' && user) {
      const target = entries.find((e) => e.id === id);
      if (target) await deleteEntryCloud(user.id, target);
      setEntries((prev) => prev.filter((e) => e.id !== id));
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.entries = store.entries.filter((e) => e.id !== id);
      });
      return;
    }
    throw new Error('You need to be signed in to delete a meal.');
  };

  const addWater = async (amountMl: number, consumedAt?: string) => {
    const safe = Math.min(5000, Math.max(1, round1(amountMl)));
    const at = consumedAt ?? new Date().toISOString();
    if (mode === 'cloud' && user) {
      const created = await addWaterCloud(user.id, safe, at);
      setWater((prev) => [created, ...prev]);
      return;
    }
    if (mode === 'demo') {
      const now = new Date().toISOString();
      const entry: WaterEntry = { id: uid('water-'), amount_ml: safe, consumed_at: at, created_at: now };
      mutateDemo((store) => {
        store.water = [entry, ...store.water];
      });
      return;
    }
    throw new Error('You need to be signed in to log water.');
  };

  const deleteWater = async (id: string) => {
    if (mode === 'cloud' && user) {
      await deleteWaterCloud(user.id, id);
      setWater((prev) => prev.filter((w) => w.id !== id));
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.water = store.water.filter((w) => w.id !== id);
      });
      return;
    }
    throw new Error('You need to be signed in to remove water entries.');
  };

  const addSavedFood = async (food: Omit<SavedFood, 'id' | 'created_at'>): Promise<SavedFood> => {
    if (mode === 'cloud' && user) {
      const saved = await addSavedFoodCloud(user.id, food as Omit<SavedFood, 'id' | 'created_at' | 'user_id'>);
      setSavedFoods((prev) => [saved, ...prev]);
      return saved;
    }
    if (mode === 'demo') {
      const saved: SavedFood = { ...food, id: uid('saved-'), created_at: new Date().toISOString() };
      mutateDemo((store) => {
        store.savedFoods = [saved, ...store.savedFoods];
      });
      return saved;
    }
    throw new Error('You need to be signed in to save foods.');
  };

  const toggleFavoriteFood = async (id: string) => {
    const target = savedFoods.find((f) => f.id === id);
    if (!target) return;
    const next = !target.is_favorite;
    if (mode === 'cloud' && user) {
      await updateSavedFoodCloud(user.id, id, { is_favorite: next });
      setSavedFoods((prev) => prev.map((f) => (f.id === id ? { ...f, is_favorite: next } : f)));
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.savedFoods = store.savedFoods.map((f) => (f.id === id ? { ...f, is_favorite: next } : f));
      });
    }
  };

  const deleteSavedFood = async (id: string) => {
    if (mode === 'cloud' && user) {
      await deleteSavedFoodCloud(user.id, id);
      setSavedFoods((prev) => prev.filter((f) => f.id !== id));
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.savedFoods = store.savedFoods.filter((f) => f.id !== id);
      });
    }
  };

  const addSavedMeal = async (name: string, items: FoodItem[], description?: string | null): Promise<SavedMeal> => {
    if (items.length === 0) throw new Error('Add at least one food before saving a meal.');
    if (mode === 'cloud' && user) {
      const saved = await addSavedMealCloud(user.id, name.trim().slice(0, 100) || 'Saved meal', description ?? null, items);
      setSavedMeals((prev) => [saved, ...prev]);
      return saved;
    }
    if (mode === 'demo') {
      const n = sumNutrition(items.map((item) => item.nutrition));
      const saved: SavedMeal = {
        id: uid('meal-'),
        name: name.trim().slice(0, 100) || 'Saved meal',
        description: description ?? null,
        items,
        total_calories: n.calories,
        total_protein: n.protein,
        total_carbs: n.carbohydrates,
        total_fat: n.fat,
        created_at: new Date().toISOString(),
      };
      mutateDemo((store) => {
        store.savedMeals = [saved, ...store.savedMeals];
      });
      return saved;
    }
    throw new Error('You need to be signed in to save meals.');
  };

  const deleteSavedMeal = async (id: string) => {
    if (mode === 'cloud' && user) {
      await deleteSavedMealCloud(user.id, id);
      setSavedMeals((prev) => prev.filter((m) => m.id !== id));
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.savedMeals = store.savedMeals.filter((m) => m.id !== id);
      });
    }
  };

  const clearChat = async () => {
    if (mode === 'cloud' && user) {
      await clearChatCloud(user.id);
      setMessages([]);
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.messages = [];
      });
      setMessages([]);
    }
  };

  const sendMessage = async (raw: string) => {
    const content = raw.trim();
    if (!content) return;
    const now = new Date().toISOString();
    const userMsg: ChatMessage = { id: uid('msg-'), role: 'user', content, created_at: now };

    const tKey = todayKey();
    const yKey = addDaysKey(tKey, -1);
    const todayEntries = entries.filter((e) => dateKeyOf(e.consumed_at) === tKey);
    const yesterdayEntries = entries.filter((e) => dateKeyOf(e.consumed_at) === yKey);
    const todayWaterMl = water.filter((w) => dateKeyOf(w.consumed_at) === tKey).reduce((s, w) => s + Number(w.amount_ml || 0), 0);
    const yesterdayWaterMl = water.filter((w) => dateKeyOf(w.consumed_at) === yKey).reduce((s, w) => s + Number(w.amount_ml || 0), 0);
    const weekKeys = lastNDates(7, tKey);
    const weekKeySet = new Set(weekKeys);
    const weekEntries = entries.filter((e) => weekKeySet.has(dateKeyOf(e.consumed_at)));
    const weekLoggedKeys = new Set(weekEntries.map((e) => dateKeyOf(e.consumed_at)));
    const weekLoggedDivisor = Math.max(1, weekLoggedKeys.size);
    const weekTotals = sumEntries(weekEntries);
    const weekWaterMl = water
      .filter((w) => weekKeySet.has(dateKeyOf(w.consumed_at)))
      .reduce((sum, w) => sum + Number(w.amount_ml || 0), 0);
    const ctx: AssistantContext = {
      profile,
      goals,
      todayEntries,
      yesterdayEntries,
      todayWaterMl,
      yesterdayWaterMl,
      units: profile?.units ?? 'imperial',
      recent: {
        days: 7,
        daysLogged: weekLoggedKeys.size,
        mealsLogged: weekEntries.length,
        avgCalories: weekTotals.calories / weekLoggedDivisor,
        avgProtein: weekTotals.protein / weekLoggedDivisor,
        avgFiber: weekTotals.fiber / weekLoggedDivisor,
        avgWaterMl: weekWaterMl / weekLoggedDivisor,
      },
    };

    setMessages((prev) => [...prev, userMsg]);
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.messages = [...store.messages, userMsg];
      });
    }

    let answer = '';
    if (shouldTryServerAI()) {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 45000);
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: content, context: toCompactContext(ctx) }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as { answer?: unknown };
          if (typeof json.answer === 'string' && json.answer.trim()) answer = json.answer.trim().slice(0, 6000);
        }
      } catch {
        // Fall back to Fare's built-in coach.
      }
    }
    if (!answer) answer = localAssistantAnswer(content, ctx);

    const assistantMsg: ChatMessage = {
      id: uid('msg-'),
      role: 'assistant',
      content: answer,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, assistantMsg]);

    if (mode === 'demo') {
      mutateDemo((store) => {
        store.messages = [...store.messages, assistantMsg];
      });
    } else if (mode === 'cloud' && user) {
      try {
        await addChatMessageCloud(user.id, 'user', content);
        await addChatMessageCloud(user.id, 'assistant', answer);
      } catch (error) {
        console.warn('Chat history could not be saved:', safeError(error));
      }
    }
  };

  const deleteFoodHistory = async () => {
    if (mode === 'cloud' && user) {
      await deleteAllFoodHistoryCloud(user.id);
      setEntries([]);
      setWater([]);
      return;
    }
    if (mode === 'demo') {
      mutateDemo((store) => {
        store.entries = [];
        store.water = [];
      });
      return;
    }
    throw new Error('You need to be signed in to delete history.');
  };

  const deleteMealPhotos = async (): Promise<number> => {
    if (mode === 'cloud' && user) {
      const count = entries.filter((e) => e.image_url?.startsWith('storage:')).length;
      await removeAllPhotosCloud(user.id);
      setEntries((prev) =>
        prev.map((e) =>
          e.image_url?.startsWith('storage:') ? { ...e, image_url: null, image_display_url: null } : e,
        ),
      );
      return count;
    }
    if (mode === 'demo') {
      let count = 0;
      mutateDemo((store) => {
        store.entries = store.entries.map((e) => {
          if (e.image_url?.startsWith('data:')) {
            count += 1;
            return { ...e, image_url: null, image_display_url: null };
          }
          return e;
        });
      });
      return count;
    }
    return 0;
  };

  const deleteAccount = async () => {
    if (mode === 'cloud' && user) {
      await deleteAccountCloud(user.id);
      resetGuestState();
      return;
    }
    if (mode === 'demo') {
      try {
        window.localStorage.removeItem(DEMO_ACTIVE_KEY);
        window.localStorage.removeItem(DEMO_STORAGE_KEY);
      } catch {
        // ignore
      }
      resetGuestState();
      return;
    }
    throw new Error('No account is signed in.');
  };

  const ready = authReady && (mode === null || dataReady || Boolean(loadError));

  const value: AppContextValue = {
    ready,
    dataReady,
    mode,
    cloudAvailable: isSupabaseConfigured,
    user,
    profile,
    goals,
    entries,
    water,
    savedFoods,
    savedMeals,
    messages,
    loadError,
    theme,
    toggleTheme,
    toast,
    showToast,
    dismissToast,
    retryLoad,
    signIn,
    signUp,
    signInWithGoogle,
    requestPasswordReset,
    signOut,
    enterDemo,
    completeOnboarding,
    updateProfile,
    updateGoals,
    addEntry,
    updateEntry,
    deleteEntry,
    addWater,
    deleteWater,
    addSavedFood,
    toggleFavoriteFood,
    deleteSavedFood,
    addSavedMeal,
    deleteSavedMeal,
    sendMessage,
    clearChat,
    deleteFoodHistory,
    deleteMealPhotos,
    deleteAccount,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex justify-center px-4 lg:bottom-8" aria-live="polite" role="status">
          <div
            className={`toast pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl ${
              toast.tone === 'error'
                ? 'border-[#f1c9b9] bg-[#fff4ef] text-[#7c3417]'
                : toast.tone === 'info'
                  ? 'border-line bg-surface text-ink'
                  : 'border-[#173f2a] bg-[#173f2a] text-white'
            }`}
          >
            {toast.tone === 'error' ? (
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            ) : toast.tone === 'info' ? (
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            ) : (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#d6f28b]" aria-hidden />
            )}
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              className="-mr-1 ml-1 rounded-full p-1 opacity-70 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label="Dismiss notification"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
