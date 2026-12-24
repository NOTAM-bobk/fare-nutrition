import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = Boolean(url && anonKey && /^https?:\/\//.test(url));

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

let googleProviderPromise: Promise<boolean> | null = null;

/** Ask the Supabase project which social providers are enabled, so we only show working buttons. */
export function checkGoogleAuthAvailable(): Promise<boolean> {
  if (!supabase || !isSupabaseConfigured) return Promise.resolve(false);
  if (!googleProviderPromise) {
    googleProviderPromise = fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: anonKey },
    })
      .then(async (res) => {
        if (!res.ok) return false;
        const data = (await res.json()) as { external?: Record<string, boolean> };
        return Boolean(data.external?.google);
      })
      .catch(() => false);
  }
  return googleProviderPromise;
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Cloud accounts are not configured for this build. Use the demo to explore Fare.');
  }
  return supabase;
}
