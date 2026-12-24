/**
 * Shared helpers for Fare's Cloudflare API routes (Cloudflare Worker and Pages Functions).
 * AI is optional: without AI_API_KEY every endpoint reports "not configured"
 * with a 503, and the React app falls back to its built-in estimator and coach.
 */

export interface AiEnv {
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
}

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export const DEFAULT_AI_BASE_URL = 'https://api.openai.com/v1';
export const DEFAULT_AI_MODEL = 'gpt-4o-mini';

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getAiConfig(env: AiEnv | undefined): AiConfig | null {
  const apiKey = (env?.AI_API_KEY ?? '').trim();
  if (!apiKey) return null;
  const rawBase = (env?.AI_BASE_URL ?? DEFAULT_AI_BASE_URL).trim();
  const baseUrl = /^https:\/\//i.test(rawBase) ? rawBase.replace(/\/+$/, '') : DEFAULT_AI_BASE_URL;
  const model = (env?.AI_MODEL ?? DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL;
  return { apiKey, baseUrl, model };
}

export type ChatResult =
  | { ok: true; content: string }
  | { ok: false; status: number; detail: string };

/** Call an OpenAI-compatible /chat/completions endpoint with a timeout. */
export async function chatCompletion(
  config: AiConfig,
  payload: Record<string, unknown>,
  timeoutMs = 42000,
): Promise<ChatResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({ model: config.model, ...payload }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, status: res.status, detail: text.slice(0, 400) || res.statusText };
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const raw = data?.choices?.[0]?.message?.content;
    let content = '';
    if (typeof raw === 'string') {
      content = raw;
    } else if (Array.isArray(raw)) {
      content = raw
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
            return (part as { text: string }).text;
          }
          return '';
        })
        .join('');
    }
    if (!content.trim()) return { ok: false, status: 502, detail: 'The model returned an empty response.' };
    return { ok: true, content };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Unknown upstream error';
    return { ok: false, status: detail.toLowerCase().includes('abort') ? 504 : 502, detail };
  } finally {
    clearTimeout(timer);
  }
}

// Best-effort per-isolate rate limiting for the AI routes. Each Cloudflare isolate keeps
// its own short window; add a Cloudflare WAF rate-limit rule if you need a hard global cap.
const rateBuckets = new Map<string, number[]>();
const MAX_RATE_BUCKETS = 4000;

export function enforceRateLimit(request: Request, scope: string, limit: number, windowMs = 60_000): Response | null {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip =
    request.headers.get('cf-connecting-ip')?.trim() ||
    forwarded?.split(',')[0]?.trim() ||
    'unknown';
  const now = Date.now();
  const key = `${scope}:${ip}`;
  const recent = (rateBuckets.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    const res = jsonResponse(
      { error: 'Too many requests. Please wait a moment and try again.', code: 'RATE_LIMITED' },
      429,
    );
    res.headers.set('Retry-After', String(retryAfter));
    return res;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    for (const [bucketKey, times] of rateBuckets) {
      if (times.every((time) => now - time >= windowMs)) rateBuckets.delete(bucketKey);
      if (rateBuckets.size <= MAX_RATE_BUCKETS / 2) break;
    }
  }
  return null;
}

/** Extract the first JSON object from a model reply, tolerating code fences and extra prose. */
export function extractJsonObject(text: string): unknown | null {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function clampNumber(value: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.min(max, Math.max(min, n));
  return Math.round(clamped * 10) / 10;
}

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
