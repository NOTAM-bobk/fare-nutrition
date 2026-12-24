/// <reference types="@cloudflare/workers-types" />
import { getAiConfig, jsonResponse, type AiEnv } from './_utils';

export const onRequestGet: PagesFunction<AiEnv> = async ({ env }) => {
  const config = getAiConfig(env);
  return jsonResponse({
    ok: true,
    service: 'fare-nutrition',
    aiConfigured: Boolean(config),
    model: config ? config.model : null,
    time: new Date().toISOString(),
  });
};
