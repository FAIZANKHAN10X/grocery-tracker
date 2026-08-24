/**
 * Public barrel for Supabase helpers + browser client.
 * Prefer `@/lib/supabase/client` / `server` for new code.
 */

export {
  type SupabaseConfig,
  getEnvSupabaseConfig,
  isSupabaseConfigured,
  getConfiguredProjectHost,
  getAuthCallbackUrl,
} from "./supabase/config";

import { getEnvSupabaseConfig } from "./supabase/config";

export {
  createClient,
  createAuthBrowserClient,
  supabase,
} from "./supabase/client";

/**
 * Auth-service health probe (read-only; no user session or table access).
 * Used by the Settings integration status card.
 */
export async function checkSupabaseAuthHealth(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const { url, anonKey } = getEnvSupabaseConfig();
  if (!url || !anonKey) {
    return { ok: false, error: "Supabase env is not configured." };
  }

  try {
    const healthUrl = `${url.replace(/\/$/, "")}/auth/v1/health`;
    const res = await fetch(healthUrl, {
      method: "GET",
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    if (!res.ok) {
      return { ok: false, error: `Auth service unavailable (${res.status}).` };
    }
    return { ok: true };
  } catch (cause) {
    return {
      ok: false,
      error: cause instanceof Error ? cause.message : "Connection failed.",
    };
  }
}
