import type { AnalysisResult, FoodItem, Nutrition } from '@/types';
import { EMPTY_NUTRITION } from '@/types';
import {
  FOOD_BY_ID,
  SAMPLE_PLATES,
  SAMPLE_PLATE_ITEMS,
  extractGrams,
  findSeedsInText,
  normalizeFoodText,
  samplePlateItems,
  seedItem,
  seedOption,
  optionToFoodItem,
  findSeedByName,
} from './foodDatabase';
import { scaleNutrition, sumNutrition } from './nutrition';
import { round1, uid } from './utils';

export interface AnalyzeInput {
  imageDataUrl?: string;
  imageName?: string;
  sampleId?: string;
  description?: string;
}

function shouldUseServer() {
  return Boolean(import.meta.env.PROD) && import.meta.env.VITE_DISABLE_AI !== '1';
}

function normalizeServerResult(payload: unknown): AnalysisResult | null {
  if (!payload || typeof payload !== 'object') return null;
  const result = (payload as { result?: unknown }).result;
  if (!result || typeof result !== 'object') return null;
  const raw = result as Record<string, unknown>;
  if (!Array.isArray(raw.items)) return null;
  const items: FoodItem[] = [];
  for (const entry of raw.items.slice(0, 12)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const name = String(e.name ?? '').trim().slice(0, 90);
    const grams = Number(e.grams);
    const nRaw = (e.nutrition && typeof e.nutrition === 'object' ? e.nutrition : e) as Record<string, unknown>;
    const nutrition: Nutrition = { ...EMPTY_NUTRITION };
    for (const key of Object.keys(EMPTY_NUTRITION) as (keyof Nutrition)[]) {
      const value = Number(nRaw[key] ?? 0);
      nutrition[key] = Number.isFinite(value) && value >= 0 ? round1(value) : 0;
    }
    if (!name || !Number.isFinite(grams) || grams <= 0 || nutrition.calories <= 0) continue;
    const conf = Number(e.confidence);
    items.push({
      id: uid('item-'),
      name,
      grams: Math.min(3000, Math.round(grams)),
      confidence: Number.isFinite(conf) ? Math.min(1, Math.max(0, conf)) : 0.7,
      nutrition,
      is_estimated: Boolean(e.is_estimated ?? nRaw.is_estimated ?? false),
    });
  }
  if (items.length === 0) return null;
  const avg = items.reduce((s, i) => s + (i.confidence ?? 0.7), 0) / items.length;
  return {
    items,
    meal_name: String(raw.meal_name ?? '').trim().slice(0, 80) || suggestMealName(items),
    confidence: round1(avg),
    source: 'ai',
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 300) : undefined,
  };
}

async function analyzeWithServer(input: AnalyzeInput): Promise<AnalysisResult | null> {
  if (!shouldUseServer()) return null;
  if (!input.imageDataUrl && !input.description) return null;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45000);
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: input.imageDataUrl,
        description: input.description,
        meal_name_hint: input.imageName,
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    return normalizeServerResult(json);
  } catch {
    return null;
  }
}

function shortName(name: string): string {
  const words = name.replace(/\(.*?\)/g, '').trim().split(/\s+/);
  if (words.length <= 2) return name.trim();
  return words.slice(0, 2).join(' ');
}

export function suggestMealName(items: FoodItem[]): string {
  if (items.length === 0) return 'Meal';
  if (items.length === 1) return items[0].name;
  const hasBowl = items.some((i) => /rice|quinoa|oats|oatmeal|bowl|granola|yogurt|curry|stew|soup/i.test(i.name));
  return `${shortName(items[0].name)} & ${shortName(items[1].name)}${items.length > 2 ? ` + ${items.length - 2}` : ''}${hasBowl ? ' bowl' : ' plate'}`;
}

/** Name egg dishes by how the person described them. */
function eggPreparationName(piece: string): string | null {
  const lower = piece.toLowerCase();
  if (/scrambl/.test(lower)) return 'Scrambled eggs';
  if (/poach/.test(lower)) return 'Poached egg';
  if (/fried/.test(lower)) return 'Fried egg';
  if (/hard[\s-]?boiled/.test(lower)) return 'Hard-boiled egg';
  if (/boiled/.test(lower)) return 'Boiled egg';
  if (/omelet|omelette/.test(lower)) return 'Omelette';
  return null;
}

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'with',
  'some',
  'my',
  'the',
  'of',
  'on',
  'in',
  'for',
  'plus',
  'plate',
  'meal',
  'lunch',
  'dinner',
  'breakfast',
  'snack',
  'today',
  'i',
  'had',
  'ate',
  'eat',
  'about',
  'cup',
  'cups',
  'bowl',
  'serving',
  'slices',
  'slice',
]);

function guessGenericPer100(name: string): Nutrition {
  const lower = name.toLowerCase();
  let base: Partial<Nutrition> = { calories: 120, protein: 6, carbohydrates: 13, fat: 5, fiber: 2, sugar: 4, sodium: 180 };
  if (/oil|butter|dressing|mayo|sauce|gravy/.test(lower)) {
    base = { calories: 320, protein: 1, carbohydrates: 6, fat: 33, fiber: 0, sugar: 4, sodium: 500 };
  } else if (/cheese|cream|paneer/.test(lower)) {
    base = { calories: 330, protein: 21, carbohydrates: 3, fat: 26, fiber: 0, sugar: 1, sodium: 520, calcium: 500 };
  } else if (/rice|bread|pasta|noodle|tortilla|roti|potato|corn/.test(lower)) {
    base = { calories: 170, protein: 4, carbohydrates: 32, fat: 2.5, fiber: 2.2, sugar: 1.5, sodium: 180 };
  } else if (/chicken|beef|pork|turkey|lamb|fish|tuna|paneer|egg|protein/.test(lower)) {
    base = { calories: 180, protein: 24, carbohydrates: 2, fat: 8, fiber: 0, sugar: 0.5, sodium: 190 };
  } else if (/berry|berries|fruit|apple|mango|orange|melon|grape|peach|pear/.test(lower)) {
    base = { calories: 55, protein: 0.8, carbohydrates: 13, fat: 0.3, fiber: 2.5, sugar: 9, sodium: 2, vitamin_c: 18 };
  } else if (/salad|greens|spinach|kale|broccoli|vegetable|veggie|carrot|pepper|cucumber|tomato/.test(lower)) {
    base = { calories: 38, protein: 2.2, carbohydrates: 6, fat: 1.4, fiber: 2.3, sugar: 2.5, sodium: 40, vitamin_a: 170, vitamin_c: 22 };
  } else if (/milk|yogurt|smoothie|latte|drink/.test(lower)) {
    base = { calories: 65, protein: 4, carbohydrates: 7, fat: 2.4, fiber: 0.2, sugar: 5.5, sodium: 45, calcium: 110 };
  } else if (/cake|cookie|chocolate|dessert|ice cream|pastry|sweet/.test(lower)) {
    base = { calories: 380, protein: 4, carbohydrates: 52, fat: 17, fiber: 2, sugar: 34, sodium: 220 };
  }
  return { ...EMPTY_NUTRITION, ...base };
}

function genericItem(label: string): FoodItem | null {
  const cleaned = label
    .replace(/\b\d+(?:\.\d+)?\s*(?:g|grams?|oz|ounces?|cups?|tbsp|tsp|slices?|pieces?|bowls?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.toLowerCase().split(/\s+/).filter((w) => w && !STOP_WORDS.has(w));
  if (words.length === 0) return null;
  const name = cleaned
    .split(/\s+/)
    .slice(0, 6)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .replace(/[.,;]+$/g, '');
  const per100 = guessGenericPer100(cleaned);
  const grams = /sauce|dressing|oil|butter/.test(cleaned) ? 30 : /bowl/.test(cleaned) ? 300 : 110;
  return {
    id: uid('item-'),
    name,
    grams,
    confidence: 0.42,
    nutrition: scaleNutrition(per100, grams / 100),
    is_estimated: true,
  };
}

function analyzeText(text: string): { items: FoodItem[]; compositeMeal: boolean } {
  const pieces = text
    .split(/[,;\n&+]|\bplus\b/i)
    .map((p) => p.trim())
    .filter(Boolean);
  const items: FoodItem[] = [];
  let compositeMeal = false;
  if (pieces.length === 0 && text.trim()) pieces.push(text.trim());

  for (const piece of pieces) {
    const matches = findSeedsInText(piece);
    if (matches.length > 0) {
      const pieceNormLength = normalizeFoodText(piece).length;
      if (matches.length === 1 && matches[0].seed.category === 'Meals' && matches[0].length >= pieceNormLength * 0.65) {
        compositeMeal = true;
      }
      for (const m of matches) {
        const grams = extractGrams(piece, m.seed, m.keyword);
        const confidence =
          matches.length === 1 && m.length >= pieceNormLength * 0.65 ? 0.86 : m.seed.category === 'Meals' ? 0.8 : 0.76;
        const item = optionToFoodItem(seedOption(m.seed), grams, confidence);
        if (m.seed.id === 'egg') {
          const eggName = eggPreparationName(m.keyword) ?? (matches.length === 1 ? eggPreparationName(piece) : null);
          if (eggName) item.name = eggName;
        }
        items.push(item);
      }
      // If the piece has one strong composite meal match, don't add extra items from the same phrase.
      if (items.length > 0 && matches.some((m) => m.seed.category === 'Meals' && m.length >= 14 && matches.length === 1)) {
        continue;
      }
    } else {
      const generic = genericItem(piece);
      if (generic) items.push(generic);
    }
  }

  // Deduplicate generic duplicates with the same name.
  const seen = new Set<string>();
  const unique = items.filter((item) => {
    const key = item.name.toLowerCase();
    if (seen.has(key) && item.is_estimated) return false;
    seen.add(key);
    return true;
  });
  return { items: unique.slice(0, 12), compositeMeal };
}

function itemsFromSpec(spec: { seedId: string; grams: number; confidence: number }[]): FoodItem[] {
  return spec.map((s) => seedItem(s.seedId, s.grams, s.confidence));
}

const PLATE_TEMPLATES = {
  garden: {
    name: 'Garden grain bowl',
    confidence: 0.56,
    items: [
      { seedId: 'quinoa', grams: 150, confidence: 0.6 },
      { seedId: 'broccoli', grams: 100, confidence: 0.55 },
      { seedId: 'chickpeas', grams: 110, confidence: 0.52 },
      { seedId: 'avocado', grams: 60, confidence: 0.5 },
      { seedId: 'salad-greens', grams: 60, confidence: 0.48 },
      { seedId: 'olive-oil', grams: 10, confidence: 0.5 },
    ],
  },
  warm: {
    name: 'Roasted chicken plate',
    confidence: 0.52,
    items: [
      { seedId: 'chicken-breast', grams: 130, confidence: 0.58 },
      { seedId: 'brown-rice', grams: 160, confidence: 0.54 },
      { seedId: 'carrots', grams: 90, confidence: 0.52 },
      { seedId: 'olive-oil', grams: 10, confidence: 0.48 },
    ],
  },
  bright: {
    name: 'Berry yogurt bowl',
    confidence: 0.54,
    items: [
      { seedId: 'greek-yogurt', grams: 170, confidence: 0.6 },
      { seedId: 'granola', grams: 40, confidence: 0.55 },
      { seedId: 'blueberries', grams: 70, confidence: 0.52 },
      { seedId: 'strawberries', grams: 60, confidence: 0.5 },
    ],
  },
  balanced: {
    name: 'Balanced plate',
    confidence: 0.5,
    items: [
      { seedId: 'salmon', grams: 120, confidence: 0.54 },
      { seedId: 'quinoa', grams: 140, confidence: 0.52 },
      { seedId: 'broccoli', grams: 90, confidence: 0.5 },
    ],
  },
};

interface Palette {
  green: number;
  warm: number;
  bright: number;
  pink: number;
}

async function readPalette(dataUrl: string): Promise<Palette | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let green = 0;
        let warm = 0;
        let pink = 0;
        let luma = 0;
        const total = size * size;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          luma += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (g > r * 1.06 && g > b * 1.08 && g > 45) green += 1;
          if (r > b * 1.22 && r > g * 1.03 && r > 85) warm += 1;
          if (r > 130 && r > g * 1.18 && b > 75) pink += 1;
        }
        resolve({ green: green / total, warm: warm / total, bright: luma / total / 255, pink: pink / total });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function analyzeImageFallback(input: AnalyzeInput): Promise<AnalysisResult> {
  // A descriptive filename can be treated as a food description.
  if (input.imageName) {
    const stem = input.imageName.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
    if (!/^(img|image|photo|upload|screenshot|pxl|dsc|whatsapp|file)[\s\d-]*$/i.test(stem.trim())) {
      const parsed = analyzeText(stem);
      if (parsed.items.length > 0) {
        const avg = parsed.items.reduce((s, i) => s + (i.confidence ?? 0.7), 0) / parsed.items.length;
        return {
          items: parsed.items,
          meal_name: parsed.compositeMeal ? parsed.items[0].name : suggestMealName(parsed.items),
          confidence: round1(Math.min(0.85, avg)),
          source: 'builtin',
          notes: 'Estimated from the filename and Fare’s food library. Adjust items and portions as needed.',
        };
      }
    }
  }

  const palette = input.imageDataUrl ? await readPalette(input.imageDataUrl) : null;
  let key: keyof typeof PLATE_TEMPLATES = 'balanced';
  if (palette) {
    if (palette.green > 0.2) key = 'garden';
    else if (palette.bright > 0.64 && (palette.pink > 0.06 || palette.warm > 0.08)) key = 'bright';
    else if (palette.warm > 0.22) key = 'warm';
    else if (palette.bright > 0.66) key = 'bright';
  }
  const template = PLATE_TEMPLATES[key];
  return {
    items: itemsFromSpec(template.items),
    meal_name: template.name,
    confidence: template.confidence,
    source: 'builtin',
    notes: 'No vision AI is connected, so Fare matched the photo colors to a likely plate. Check the items and portions before saving.',
  };
}

export async function analyzeLocally(input: AnalyzeInput): Promise<AnalysisResult> {
  if (input.sampleId && SAMPLE_PLATE_ITEMS[input.sampleId]) {
    const items = samplePlateItems(input.sampleId);
    if (items.length > 0) {
      const avg = items.reduce((s, i) => s + (i.confidence ?? 0.8), 0) / items.length;
      const meta = SAMPLE_PLATES.find((p) => p.id === input.sampleId);
      return {
        items,
        meal_name: meta?.name ?? suggestMealName(items),
        confidence: round1(avg),
        source: 'builtin',
        notes: 'Estimated from Fare’s food library. Portions are a starting point, so adjust anything that looks off.',
      };
    }
  }

  if (input.description && input.description.trim().length >= 2) {
    const parsed = analyzeText(input.description);
    if (parsed.items.length > 0) {
      const avg = parsed.items.reduce((s, i) => s + (i.confidence ?? 0.7), 0) / parsed.items.length;
      const hasGeneric = parsed.items.some((i) => i.is_estimated);
      return {
        items: parsed.items,
        meal_name: parsed.compositeMeal ? parsed.items[0].name : suggestMealName(parsed.items),
        confidence: round1(avg),
        source: 'builtin',
        notes: hasGeneric
          ? 'Some items were rough estimates from Fare’s food library. Double-check names, portions, and nutrition before saving.'
          : 'Estimated from Fare’s food library. Adjust portions if needed before saving.',
      };
    }
  }

  if (input.imageDataUrl || input.imageName) {
    return analyzeImageFallback(input);
  }

  throw new Error('Add a photo or describe your meal to analyze it.');
}

export async function analyzeMeal(input: AnalyzeInput): Promise<AnalysisResult> {
  const remote = await analyzeWithServer(input);
  if (remote) return remote;
  return analyzeLocally(input);
}

/** Re-scale a food item when its gram amount changes. */
export function rescaleItem(item: FoodItem, newGrams: number): FoodItem {
  const safe = Math.max(0, Math.min(3000, Number(newGrams) || 0));
  const factor = item.grams > 0 ? safe / item.grams : 0;
  return {
    ...item,
    grams: round1(safe),
    nutrition: factor > 0 ? scaleNutrition(item.nutrition, factor) : { ...EMPTY_NUTRITION },
  };
}

export function totalOfItems(items: FoodItem[]): Nutrition {
  return sumNutrition(items.map((i) => i.nutrition));
}

/** Build a library item from an arbitrary analyzed name (used by the server route as well). */
export function itemFromDishName(name: string, grams: number, confidence: number): FoodItem | null {
  const seed = findSeedByName(name);
  if (seed) return optionToFoodItem(seedOption(seed), grams, confidence);
  if (!FOOD_BY_ID[name]) return genericItem(name);
  return null;
}
