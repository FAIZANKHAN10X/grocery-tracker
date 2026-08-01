import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getEnvSupabaseConfig,
  resolveSupabaseConfig,
  type SupabaseConfig,
} from "./config";

/**
 * Browser Supabase client (cookie storage via @supabase/ssr).
 *
 * Auth/OAuth + middleware share the env project so the PKCE code verifier
 * cookie written at sign-in is the same one the callback route reads.
 *
 * Optional Settings override still applies for data after reinit, but Google
 * sign-in always uses the env project (see createAuthBrowserClient).
 */

let browserClient: SupabaseClient | null = null;
let browserClientKey = "";

function clientKey(config: SupabaseConfig): string {
  return `${config.url.trim()}|${config.anonKey.trim()}`;
}

function makeBrowserClient(config: SupabaseConfig): SupabaseClient {
  const url = config.url.trim() || "https://placeholder.supabase.co";
  const anonKey = config.anonKey.trim() || "placeholder-anon-key";

  if (!config.url.trim() || !config.anonKey.trim()) {
    console.warn(
      "[supabase] Missing Supabase URL or anon key. Set NEXT_PUBLIC_* env vars.",
    );
  }

  // @supabase/ssr stores session + PKCE verifier in cookies (not localStorage).
  return createBrowserClient(url, anonKey);
}

/**
 * Primary browser client for app data + session reads.
 * Uses env project so auth cookies align with middleware/callback.
 * After Settings save, call reinitSupabaseClient() to pick up overrides.
 */
export function createClient(): SupabaseClient {
  // Prefer env for the long-lived singleton so OAuth PKCE stays coherent.
  // If a local override is active, use it (user explicitly switched project).
  const config = resolveSupabaseConfig();
  const key = clientKey(config);

  if (browserClient && browserClientKey === key) {
    return browserClient;
  }

  browserClient = makeBrowserClient(config);
  browserClientKey = key;
  return browserClient;
}

/** Always env — used for Google OAuth start so verifier cookie matches callback. */
export function createAuthBrowserClient(): SupabaseClient {
  return makeBrowserClient(getEnvSupabaseConfig());
}

export function reinitSupabaseClient(): SupabaseClient {
  browserClient = null;
  browserClientKey = "";
  return createClient();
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
