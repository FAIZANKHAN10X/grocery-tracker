import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser Supabase client (anon key only — never service_role).
 * No auth/RLS in this phase — anon access depends on project grants.
 *
 * Config resolution:
 * 1. Optional local override in localStorage (Settings UI)
 * 2. Else NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
 *
 * Local shape (JSON): { "url": "https://….supabase.co", "anonKey": "…" }
 * Key: grocery-tracker.supabase
 *
 * Client can be recreated via reinitSupabaseClient() after a config change.
 */

/** localStorage key for optional custom project config. */
export const SUPABASE_CONFIG_STORAGE_KEY = "grocery-tracker.supabase";

export type SupabaseConfig = {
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

/** Environment defaults only (no local override). */
export function getEnvSupabaseConfig(): SupabaseConfig {
  return {
    url: readEnvUrl() ?? "",
    anonKey: readEnvAnonKey() ?? "",
  };
}

/** Saved local override, or null if none / invalid. */
export function getSavedSupabaseConfig(): SupabaseConfig | null {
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
  const local = getSavedSupabaseConfig();
  if (local) return local;
  return getEnvSupabaseConfig();
}

/** True when a localStorage override is active. */
export function hasSavedSupabaseConfig(): boolean {
  return getSavedSupabaseConfig() !== null;
}

/**
 * Persist custom project config. Does not reinit — caller should call
 * reinitSupabaseClient() after a successful save.
 */
export function saveSupabaseConfig(config: SupabaseConfig): void {
  const url = config.url.trim();
  const anonKey = config.anonKey.trim();
  window.localStorage.setItem(
    SUPABASE_CONFIG_STORAGE_KEY,
    JSON.stringify({ url, anonKey }),
  );
}

/**
 * Remove local override. Does not reinit — caller should call
 * reinitSupabaseClient() after reset.
 */
export function clearSupabaseConfig(): void {
  window.localStorage.removeItem(SUPABASE_CONFIG_STORAGE_KEY);
}

const clientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
} as const;

function makeClientFrom(config: SupabaseConfig): SupabaseClient {
  const url = config.url.trim();
  const anonKey = config.anonKey.trim();

  if (!url || !anonKey) {
    console.warn(
      "[supabase] Missing Supabase URL or anon key. Set NEXT_PUBLIC_* env vars or save a configuration in Settings.",
    );
  }

  return createClient(
    url || "https://placeholder.supabase.co",
    anonKey || "placeholder-anon-key",
    clientOptions,
  );
}

function makeClient(): SupabaseClient {
  return makeClientFrom(resolveSupabaseConfig());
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

/**
 * Validate fields for Settings save/test.
 * URL must be HTTPS; anon key non-empty.
 */
export function validateSupabaseConfig(
  url: string,
  anonKey: string,
): { ok: true; config: SupabaseConfig } | { ok: false; error: string } {
  const trimmedUrl = url.trim();
  const trimmedKey = anonKey.trim();

  if (!trimmedUrl) {
    return { ok: false, error: "Supabase URL is required." };
  }
  if (!trimmedKey) {
    return { ok: false, error: "Anon key is required." };
  }

  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.protocol !== "https:") {
      return { ok: false, error: "URL must use HTTPS." };
    }
  } catch {
    return { ok: false, error: "Enter a valid HTTPS URL." };
  }

  return { ok: true, config: { url: trimmedUrl, anonKey: trimmedKey } };
}

/**
 * Lightweight connectivity check with a temporary client.
 * Does not change the app-wide `supabase` client or localStorage.
 * Never logs credentials.
 */
export async function testSupabaseConnection(
  url: string,
  anonKey: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const validated = validateSupabaseConfig(url, anonKey);
  if (!validated.ok) return validated;

  try {
    const client = makeClientFrom(validated.config);
    // Head request against a core table — cheap and schema-compatible.
    const { error } = await client
      .from("stores")
      .select("id", { count: "exact", head: true });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (cause) {
    return {
      ok: false,
      error:
        cause instanceof Error ? cause.message : "Connection failed.",
    };
  }
}
