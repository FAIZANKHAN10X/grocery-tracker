/**
 * Public barrel for Supabase helpers + browser client.
 * Prefer `@/lib/supabase/client` / `server` for new code.
 */

export {
  SUPABASE_CONFIG_STORAGE_KEY,
  type SupabaseConfig,
  getEnvSupabaseConfig,
  getSavedSupabaseConfig,
  resolveSupabaseConfig,
  hasSavedSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig,
  validateSupabaseConfig,
  isSupabaseConfigured,
  getAuthCallbackUrl,
} from "./supabase/config";

export {
  createClient,
  createAuthBrowserClient,
  reinitSupabaseClient,
  supabase,
} from "./supabase/client";

export async function testSupabaseConnection(
  url: string,
  anonKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { validateSupabaseConfig } = await import("./supabase/config");
  const validated = validateSupabaseConfig(url, anonKey);
  if (!validated.ok) return validated;

  try {
    // Auth health — does not require a user session or table RLS.
    const healthUrl = `${validated.config.url.replace(/\/$/, "")}/auth/v1/health`;
    const res = await fetch(healthUrl, {
      method: "GET",
      headers: {
        apikey: validated.config.anonKey,
        Authorization: `Bearer ${validated.config.anonKey}`,
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        error: `Connection failed (${res.status}). Check URL and anon key.`,
      };
    }
    return { ok: true };
  } catch (cause) {
    return {
      ok: false,
      error: cause instanceof Error ? cause.message : "Connection failed.",
    };
  }
}
