import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost as analyze } from '../functions/api/analyze';
import { onRequestPost as assistant } from '../functions/api/assistant';
import { enforceRateLimit, extractJsonObject, getAiConfig, type AiEnv } from '../functions/api/_utils';

const ENV: AiEnv = { AI_API_KEY: 'test-key', AI_MODEL: 'test-vision-model' };

function call(path: string, body: unknown, env: AiEnv = ENV, ip = '203.0.113.10') {
  const request = new Request(`https://fare.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify(body),
  });
  return { request, env } as Parameters<typeof analyze>[0];
}

function mockModel(content: string, status = 200) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AI function utilities', () => {
  it('returns null config without a key and rejects non-HTTPS base URLs', () => {
    expect(getAiConfig({})).toBeNull();
    expect(getAiConfig({ AI_API_KEY: '  ' })).toBeNull();
    const config = getAiConfig({ AI_API_KEY: 'k', AI_BASE_URL: 'http://insecure.example/v1' });
    expect(config?.baseUrl).toBe('https://api.openai.com/v1');
    expect(config?.model).toBe('gpt-4o-mini');
    const custom = getAiConfig({ AI_API_KEY: 'k', AI_BASE_URL: 'https://models.example/v1/', AI_MODEL: ' vision-1 ' });
    expect(custom).toEqual({ apiKey: 'k', baseUrl: 'https://models.example/v1', model: 'vision-1' });
  });

  it('extracts JSON from fenced or chatty replies', () => {
    expect(extractJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJsonObject('Here you go: {"b": [1,2]} thanks')).toEqual({ b: [1, 2] });
    expect(extractJsonObject('no json here')).toBeNull();
  });

  it('rate limits per IP and scope with Retry-After', () => {
    const req = (ip: string) =>
      new Request('https://fare.test/api/test', { headers: { 'cf-connecting-ip': ip } });
    expect(enforceRateLimit(req('198.51.100.1'), 'unit-a', 2, 60_000)).toBeNull();
    expect(enforceRateLimit(req('198.51.100.1'), 'unit-a', 2, 60_000)).toBeNull();
    const blocked = enforceRateLimit(req('198.51.100.1'), 'unit-a', 2, 60_000);
    expect(blocked?.status).toBe(429);
    expect(Number(blocked?.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(enforceRateLimit(req('198.51.100.2'), 'unit-a', 2, 60_000)).toBeNull();
    expect(enforceRateLimit(req('198.51.100.1'), 'unit-b', 2, 60_000)).toBeNull();
  });
});

describe('POST /api/analyze', () => {
  it('returns 503 when AI is not configured', async () => {
    const res = await analyze(call('/api/analyze', { description: 'two eggs' }, {}));
    expect(res.status).toBe(503);
    expect((await res.json()) as { code: string }).toMatchObject({ code: 'AI_NOT_CONFIGURED' });
  });

  it('validates the request body', async () => {
    const bad = await analyze(call('/api/analyze', { description: ' ' }, ENV, '203.0.113.11'));
    expect(bad.status).toBe(400);
    const badImage = await analyze(call('/api/analyze', { image: 'data:text/html;base64,AAAA' }, ENV, '203.0.113.12'));
    expect(badImage.status).toBe(400);
  });

  it('sanitizes the model JSON and fills missing calories from macros', async () => {
    const fetchMock = mockModel(
      JSON.stringify({
        meal_name: 'Eggs on sourdough',
        confidence: 0.91,
        notes: 'Estimated from the description.',
        items: [
          {
            name: 'Scrambled eggs',
            grams: 100,
            confidence: 0.92,
            nutrition: { calories: 150, protein: 13, carbohydrates: 1, fat: 11, fiber: 0, sodium: 170 },
          },
          {
            name: 'Sourdough toast',
            grams: 60,
            confidence: 0.88,
            nutrition: { protein: 7, carbohydrates: 29, fat: 1, fiber: 2 },
          },
          { name: 'ignored zero grams', grams: 0, nutrition: { calories: 50 } },
        ],
      }),
    );
    const res = await analyze(
      call('/api/analyze', { description: '2 scrambled eggs with 1 slice of sourdough toast' }, ENV, '203.0.113.13'),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result: { meal_name: string; confidence: number; items: { name: string; grams: number; nutrition: Record<string, number>; is_estimated: boolean }[] };
    };
    expect(json.result.meal_name).toBe('Eggs on sourdough');
    expect(json.result.items).toHaveLength(2);
    // 7*4 + 29*4 + 1*9 = 153 kcal
    expect(json.result.items[1].nutrition.calories).toBe(153);
    expect(json.result.items[0].is_estimated).toBe(false);
    expect(json.result.confidence).toBeCloseTo(0.9, 1);

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as { model: string; messages: { content: unknown }[] };
    expect(sent.model).toBe('test-vision-model');
    expect(String(sent.messages[0].content)).toContain('Return ONLY one valid JSON object');
    expect(String(sent.messages[1].content)).toContain('2 scrambled eggs');
  });

  it('returns 422 when the model finds no food and 502 on upstream errors', async () => {
    mockModel('{"meal_name":"Nothing","items":[]}');
    const noFood = await analyze(call('/api/analyze', { description: 'a rock' }, ENV, '203.0.113.14'));
    expect(noFood.status).toBe(422);
    expect((await noFood.json()) as { code: string }).toMatchObject({ code: 'NO_FOOD' });

    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream down', { status: 500 })));
    const failed = await analyze(call('/api/analyze', { description: 'two eggs' }, ENV, '203.0.113.15'));
    expect(failed.status).toBe(502);
    expect((await failed.json()) as { code: string }).toMatchObject({ code: 'AI_UPSTREAM_ERROR' });
  });
});

describe('POST /api/assistant', () => {
  it('requires a question', async () => {
    const res = await assistant(call('/api/assistant', { question: '   ' }, ENV, '203.0.113.20'));
    expect(res.status).toBe(400);
  });

  it('passes diary context and cleans fenced replies', async () => {
    const fetchMock = mockModel('```text\nYou have logged 2 meals today.\n```');
    const res = await assistant(
      call('/api/assistant', { question: 'What have I eaten today?', context: { today: { totals: { calories: 553 } } } }, ENV, '203.0.113.21'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ answer: 'You have logged 2 meals today.' });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as { messages: { content: string }[] };
    expect(sent.messages[1].content).toContain('"calories":553');
    expect(sent.messages[1].content).toContain("User's question: What have I eaten today?");
  });

  it('maps an upstream 429 to AI_RATE_LIMITED', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('slow down', { status: 429 })));
    const res = await assistant(call('/api/assistant', { question: 'Snack ideas?' }, ENV, '203.0.113.22'));
    expect(res.status).toBe(429);
    expect((await res.json()) as { code: string }).toMatchObject({ code: 'AI_RATE_LIMITED' });
  });
});
