/// <reference types="@cloudflare/workers-types" />
import { jsonResponse, type AiEnv } from '../functions/api/_utils';
import { onRequestPost as analyze } from '../functions/api/analyze';
import { onRequestPost as assistant } from '../functions/api/assistant';
import { onRequestGet as health } from '../functions/api/health';

export interface WorkerEnv extends AiEnv {
  ASSETS: Fetcher;
}

type ApiHandler = PagesFunction<AiEnv>;
type ApiContext = Parameters<ApiHandler>[0];

function apiContext(request: Request, env: WorkerEnv, ctx: ExecutionContext): ApiContext {
  return {
    request: request as ApiContext['request'],
    env,
    params: {},
    data: {},
    functionPath: '',
    next: async () => new Response(null, { status: 404 }),
    waitUntil: (promise: Promise<unknown>) => ctx.waitUntil(promise),
    passThroughOnException: () => ctx.passThroughOnException(),
  } as unknown as ApiContext;
}

function methodNotAllowed(allow: string[]): Response {
  const response = jsonResponse(
    { error: `Method not allowed. Use ${allow.join(' or ')}.`, code: 'METHOD_NOT_ALLOWED' },
    405,
  );
  response.headers.set('Allow', allow.join(', '));
  return response;
}

function run(handler: ApiHandler, request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
  return Promise.resolve(handler(apiContext(request, env, ctx)));
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/health') {
      if (request.method === 'HEAD') {
        const res = await run(health, request, env, ctx);
        return new Response(null, { status: res.status, headers: res.headers });
      }
      if (request.method !== 'GET') return methodNotAllowed(['GET', 'HEAD']);
      return run(health, request, env, ctx);
    }

    if (pathname === '/api/analyze') {
      if (request.method !== 'POST') return methodNotAllowed(['POST']);
      return run(analyze, request, env, ctx);
    }

    if (pathname === '/api/assistant') {
      if (request.method !== 'POST') return methodNotAllowed(['POST']);
      return run(assistant, request, env, ctx);
    }

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'API route not found.', code: 'NOT_FOUND' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<WorkerEnv>;
