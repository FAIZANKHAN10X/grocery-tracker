import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEnvSupabaseConfig } from "./config";

/**
 * Browser Supabase client (cookie storage via @supabase/ssr).
 *
 * Auth/OAuth + middleware share the env project so the PKCE code verifier
 * cookie written at sign-in is the same one the callback route reads.
 */

let browserClient: SupabaseClient | null = null;

function makeBrowserClient(): SupabaseClient {
  const config = getEnvSupabaseConfig();
  const url = config.url || "https://placeholder.supabase.co";
  const anonKey = config.anonKey || "placeholder-anon-key";

  if (!config.url || !config.anonKey) {
    console.warn(
      "[supabase] Missing Supabase URL or anon key. Set NEXT_PUBLIC_* env vars.",
    );
  }

  // @supabase/ssr stores session + PKCE verifier in cookies (not localStorage).
  return createBrowserClient(url, anonKey);
}

/** Long-lived browser client for app data + session reads (env project). */
export function createClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = makeBrowserClient();
  }
  return browserClient;
}

/** Always env — used for Google OAuth start so verifier cookie matches callback. */
export function createAuthBrowserClient(): SupabaseClient {
  return makeBrowserClient();
}

/**
 * Lazy proxy so existing `import { supabase } from "@/lib/supabase"` keeps working
 * without constructing a client at module evaluate time (SSR-safe).
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop, _receiver) {
    const client = createClient();
    const value = Reflect.get(client, prop, client) as unknown;
    if (typeof value === "function") {
      return (value as (...args: unknown[]) => unknown).bind(client);
    }
    return value;
  },
});
