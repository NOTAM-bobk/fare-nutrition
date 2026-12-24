/// <reference types="@cloudflare/workers-types" />
import {
  chatCompletion,
  clampNumber,
  cleanText,
  enforceRateLimit,
  extractJsonObject,
  getAiConfig,
  jsonResponse,
  type AiEnv,
} from './_utils';

const NUTRIENT_KEYS = [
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
] as const;

const MICRO_MAX = 10000;

const MAX_IMAGE_CHARS = 7_500_000; // about 5.5 MB of binary image data

const SYSTEM_PROMPT = `You are Fare's meal analysis engine. You estimate the foods and nutrition in a meal from a photo and/or a text description.

Return ONLY one valid JSON object. No markdown, no commentary outside the JSON.

JSON shape:
{
  "meal_name": "short descriptive name, max 60 characters",
  "confidence": 0.0 to 1.0,
  "notes": "one short, helpful sentence about uncertainty or assumptions (max 220 characters)",
  "items": [
    {
      "name": "specific food name, max 60 characters",
      "grams": number (edible portion in grams),
      "confidence": 0.0 to 1.0,
      "nutrition": {
        "calories": number, "protein": number, "carbohydrates": number, "fat": number,
        "fiber": number, "sugar": number, "sodium": number, "saturated_fat": number,
        "unsaturated_fat": number, "cholesterol": number, "potassium": number, "calcium": number,
        "iron": number, "vitamin_a": number, "vitamin_c": number, "vitamin_d": number, "vitamin_b12": number
      }
    }
  ]
}

Rules:
- List each distinct food or drink separately, including oils, dressings, sauces, and drinks when visible or mentioned. Use 1 to 10 items.
- All nutrition numbers are totals for the stated grams of that item (NOT per 100 g). Units: grams for macros/fiber/sugar, milligrams for sodium, potassium, calcium, iron, cholesterol and vitamin C, micrograms for vitamins A, D and B12.
- Use realistic edible portion sizes. If the user gives a weight or count, honor it. If no portion is given, estimate from visual cues or typical servings.
- Keep calories consistent with macros: calories ≈ 4×protein + 4×carbohydrates + 9×fat (within about 15%).
- Set confidence per item: 0.8+ when clearly visible or explicitly described with a portion, 0.55–0.79 for reasonable guesses, below 0.55 for uncertain items.
- Use 0 for trace nutrients you cannot estimate instead of inventing precise values.
- If the image contains no food or drink, return "items": [] and say so in notes.
- Never give medical advice or weight-loss advice.`;
function buildUserPrompt(args: { description: string; hint: string; hasImage: boolean }): string {
  const lines: string[] = [];
  if (args.hasImage) {
    lines.push(
      'Analyze the meal in this image. Identify every visible food and drink, estimate portions, and return the JSON described in your instructions.',
    );
  } else {
    lines.push(
      'Analyze this meal description. Identify each food mentioned (and any obvious oil, sauce, or side implied by the cooking style), estimate portions, and return the JSON described in your instructions.',
    );
  }
  if (args.description) lines.push(`Meal description from the user: "${args.description}"`);
  if (args.hint) lines.push(`Original image filename (may hint at the content): "${args.hint}"`);
  lines.push('Return only the JSON object.');
  return lines.join('\n');
}

function sanitizeResult(parsed: unknown) {
  if (!parsed || typeof parsed !== 'object') return null;
  const raw = parsed as Record<string, unknown>;
  const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 12) : [];
  const items: {
    name: string;
    grams: number;
    confidence: number;
    is_estimated: boolean;
    nutrition: Record<string, number>;
  }[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const name = cleanText(e.name, 90);
    const rawGrams = Number(e.grams);
    if (!name || !Number.isFinite(rawGrams) || rawGrams <= 0) continue;
    const grams = Math.round(clampNumber(rawGrams, 1, 3000, 0));

    const nRaw = (e.nutrition && typeof e.nutrition === 'object' ? e.nutrition : e) as Record<string, unknown>;
    const nutrition: Record<string, number> = {};
    for (const key of NUTRIENT_KEYS) {
      if (key === 'calories') {
        nutrition[key] = clampNumber(nRaw[key], 0, 9000, 0);
      } else if (['sodium', 'potassium', 'calcium', 'iron', 'cholesterol', 'vitamin_c'].includes(key)) {
        nutrition[key] = clampNumber(nRaw[key], 0, MICRO_MAX, 0);
      } else if (['vitamin_a', 'vitamin_d', 'vitamin_b12'].includes(key)) {
        nutrition[key] = clampNumber(nRaw[key], 0, 2000, 0);
      } else {
        nutrition[key] = clampNumber(nRaw[key], 0, 2000, 0);
      }
    }
    if (nutrition.calories <= 0) {
      nutrition.calories = clampNumber(
        nutrition.protein * 4 + nutrition.carbohydrates * 4 + nutrition.fat * 9,
        0,
        9000,
        0,
      );
    }
    if (nutrition.calories <= 0) continue;

    const confidence = clampNumber(e.confidence, 0, 1, 0.72);
    items.push({
      name,
      grams,
      confidence,
      is_estimated: Boolean(e.is_estimated) || confidence < 0.65,
      nutrition,
    });
  }

  if (items.length === 0) return null;
  const avg = items.reduce((sum, item) => sum + item.confidence, 0) / items.length;
  const fallbackName =
    items.length === 1 ? items[0].name : `${items[0].name} & ${items[1].name}${items.length > 2 ? ` + ${items.length - 2}` : ''}`;
  return {
    meal_name: cleanText(raw.meal_name, 80) || fallbackName.slice(0, 80),
    notes:
      cleanText(raw.notes, 260) ||
      'Estimated by AI from your photo or description. Check each food and portion before saving.',
    confidence: Math.round(Math.min(1, Math.max(0, avg)) * 10) / 10,
    items,
  };
}

export const onRequestPost: PagesFunction<AiEnv> = async (context) => {
  const config = getAiConfig(context.env);
  if (!config) {
    return jsonResponse(
      {
        error: 'AI meal analysis is not configured on this deployment. Fare falls back to its built-in estimator.',
        code: 'AI_NOT_CONFIGURED',
      },
      503,
    );
  }

  const limited = enforceRateLimit(context.request, 'analyze', 12);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonResponse({ error: 'Send a JSON body.', code: 'BAD_REQUEST' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ error: 'Send a JSON object.', code: 'BAD_REQUEST' }, 400);
  }
  const data = body as { image?: unknown; description?: unknown; meal_name_hint?: unknown };

  const image = typeof data.image === 'string' ? data.image.trim() : '';
  if (image) {
    if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(image)) {
      return jsonResponse({ error: 'Image must be a JPEG, PNG, or WEBP data URL.', code: 'BAD_IMAGE' }, 400);
    }
    if (image.length > MAX_IMAGE_CHARS) {
      return jsonResponse({ error: 'Image is too large. Use an image under 5 MB.', code: 'IMAGE_TOO_LARGE' }, 413);
    }
  }

  const description = typeof data.description === 'string' ? data.description.trim().slice(0, 600) : '';
  if (!image && description.length < 2) {
    return jsonResponse({ error: 'Add a meal photo or a short description.', code: 'BAD_REQUEST' }, 400);
  }

  const hint = typeof data.meal_name_hint === 'string' ? data.meal_name_hint.trim().slice(0, 120) : '';
  const userText = buildUserPrompt({ description, hint, hasImage: Boolean(image) });

  const userContent = image
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: image, detail: 'auto' } },
      ]
    : userText;

  const completion = await chatCompletion(
    config,
    {
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
      temperature: 0.2,
      max_tokens: 1500,
    },
    45000,
  );

  if (!completion.ok) {
    console.error('Fare analyze upstream error:', completion.status, completion.detail);
    return jsonResponse(
      {
        error: 'The AI provider could not analyze this meal right now. Fare falls back to its built-in estimator.',
        code: completion.status === 429 ? 'AI_RATE_LIMITED' : 'AI_UPSTREAM_ERROR',
      },
      completion.status === 429 ? 429 : 502,
    );
  }

  const parsed = extractJsonObject(completion.content);
  const result = sanitizeResult(parsed);
  if (!result) {
    return jsonResponse(
      {
        error: 'The AI could not identify any food in that entry. Try a clearer photo or add more detail.',
        code: 'NO_FOOD',
      },
      422,
    );
  }

  return jsonResponse({ result });
};
