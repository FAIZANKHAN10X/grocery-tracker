import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client (anon key only — never service_role).
 * No auth/RLS in this phase — anon access depends on project grants.
 *
 * Config resolution:
 * 1. Optional local override in localStorage (future Settings UI)
 * 2. Else NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
 *
 * Local shape (JSON): { "url": "https://….supabase.co", "anonKey": "…" }
 * Key: grocery-tracker.supabase
 *
 * Client can be recreated via reinitSupabaseClient() after a config change.
 */

/** localStorage key for optional custom project config (Settings later). */
export const SUPABASE_CONFIG_STORAGE_KEY = "grocery-tracker.supabase";

type SupabaseConfig = {
  url: string;
  anonKey: string;
};

/**
 * Next.js only inlines *static* `process.env.NEXT_PUBLIC_*` access —
 * do not use dynamic `process.env[name]`.
 */
function readEnvUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readEnvAnonKey(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readLocalConfig(): SupabaseConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SUPABASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: unknown; anonKey?: unknown };
    const url = typeof parsed.url === "string" ? parsed.url.trim() : "";
    const anonKey =
      typeof parsed.anonKey === "string" ? parsed.anonKey.trim() : "";
    if (url && anonKey) return { url, anonKey };
  } catch {
    // ignore invalid JSON / private mode
  }
  return null;
}

/** Resolve active config (local override → env). Safe to call anytime. */
export function resolveSupabaseConfig(): SupabaseConfig {
  const local = readLocalConfig();
  if (local) return local;

  return {
    url: readEnvUrl() ?? "",
    anonKey: readEnvAnonKey() ?? "",
  };
}

function makeClient(): SupabaseClient {
  const { url, anonKey } = resolveSupabaseConfig();

  if (!url || !anonKey) {
    console.warn(
      "[supabase] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env.local and fill values. Optional local override: localStorage key grocery-tracker.supabase.",
    );
  }

  return createClient(
    url || "https://placeholder.supabase.co",
    anonKey || "placeholder-anon-key",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

/**
 * Live binding used by services (`import { supabase } from "@/lib/supabase"`).
 * Reassign via reinitSupabaseClient() so existing imports pick up the new client.
 */
export let supabase: SupabaseClient = makeClient();

/** Recreate the browser client from current local/env config. */
export function reinitSupabaseClient(): SupabaseClient {
  supabase = makeClient();
  return supabase;
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = resolveSupabaseConfig();
  return Boolean(url && anonKey);
}
