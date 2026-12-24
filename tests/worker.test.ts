/// <reference types="@cloudflare/workers-types" />
import { describe, expect, it, vi } from 'vitest';
import worker, { type WorkerEnv } from '../worker/index';

function makeEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  const assets = {
    fetch: vi.fn(async (request: Request) => {
      const { pathname } = new URL(request.url);
      return new Response(`asset:${pathname}`, { status: 200, headers: { 'Content-Type': 'text/html' } });
    }),
  };
  return { ASSETS: assets as unknown as Fetcher, ...overrides };
}

const ctx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

describe('Cloudflare Worker entry', () => {
  it('routes GET /api/health to the health handler', async () => {
    const res = await worker.fetch(new Request('https://fare.test/api/health'), makeEnv(), ctx);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      service: 'fare-nutrition',
      aiConfigured: false,
    });
  });

  it('answers HEAD /api/health with headers and no body', async () => {
    const res = await worker.fetch(new Request('https://fare.test/api/health', { method: 'HEAD' }), makeEnv(), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(await res.text()).toBe('');
  });

  it('routes POST /api/analyze and /api/assistant', async () => {
    const env = makeEnv();
    const analyze = await worker.fetch(
      new Request('https://fare.test/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'two eggs' }),
      }),
      env,
      ctx,
    );
    expect(analyze.status).toBe(503);
    await expect(analyze.json()).resolves.toMatchObject({ code: 'AI_NOT_CONFIGURED' });

    const assistant = await worker.fetch(
      new Request('https://fare.test/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'What should I eat next?' }),
      }),
      env,
      ctx,
    );
    expect(assistant.status).toBe(503);
    await expect(assistant.json()).resolves.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
  });

  it('rejects wrong methods with JSON 405 and an Allow header', async () => {
    const env = makeEnv();
    for (const [path, method, allow] of [
      ['/api/health', 'POST', 'GET, HEAD'],
      ['/api/analyze', 'GET', 'POST'],
      ['/api/assistant', 'PUT', 'POST'],
    ] as const) {
      const res = await worker.fetch(new Request(`https://fare.test${path}`, { method }), env, ctx);
      expect(res.status).toBe(405);
      expect(res.headers.get('Allow')).toBe(allow);
      await expect(res.json()).resolves.toMatchObject({ code: 'METHOD_NOT_ALLOWED' });
    }
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const env = makeEnv();
    for (const path of ['/api', '/api/unknown', '/api/health/extra']) {
      const res = await worker.fetch(new Request(`https://fare.test${path}`), env, ctx);
      expect(res.status).toBe(404);
      await expect(res.json()).resolves.toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it('delegates app routes and assets to the ASSETS binding', async () => {
    const env = makeEnv();
    const res = await worker.fetch(new Request('https://fare.test/app/insights'), env, ctx);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('asset:/app/insights');
    const assetsFetch = env.ASSETS.fetch as unknown as ReturnType<typeof vi.fn>;
    expect(assetsFetch).toHaveBeenCalledTimes(1);
    const passed = assetsFetch.mock.calls[0][0] as Request;
    expect(new URL(passed.url).pathname).toBe('/app/insights');
  });
});
