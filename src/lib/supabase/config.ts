/**
 * Shared Supabase URL/anon-key resolution (env + optional localStorage override).
 * Never use service_role here.
 */

export const SUPABASE_CONFIG_STORAGE_KEY = "grocery-tracker.supabase";

export type SupabaseConfig = {
  url: string;
  anonKey: string;
};

function readEnvUrl(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readEnvAnonKey(): string | undefined {
  const value = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Environment defaults only (middleware, OAuth callback, and default client). */
export function getEnvSupabaseConfig(): SupabaseConfig {
  return {
    url: readEnvUrl() ?? "",
    anonKey: readEnvAnonKey() ?? "",
  };
}

/** Saved local override, or null if none / invalid. Browser only. */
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
    // ignore
  }
  return null;
}

/**
 * Active data-client config.
 * Prefer local override when set; otherwise env.
 * OAuth + middleware always use env so PKCE cookies stay consistent.
 */
export function resolveSupabaseConfig(): SupabaseConfig {
  const local = getSavedSupabaseConfig();
  if (local) return local;
  return getEnvSupabaseConfig();
}

export function hasSavedSupabaseConfig(): boolean {
  return getSavedSupabaseConfig() !== null;
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  window.localStorage.setItem(
    SUPABASE_CONFIG_STORAGE_KEY,
    JSON.stringify({
      url: config.url.trim(),
      anonKey: config.anonKey.trim(),
    }),
  );
}

export function clearSupabaseConfig(): void {
  window.localStorage.removeItem(SUPABASE_CONFIG_STORAGE_KEY);
}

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

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getEnvSupabaseConfig();
  return Boolean(url && anonKey);
}

/** OAuth redirect target (allow-list in Supabase Auth → URL configuration). */
export function getAuthCallbackUrl(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/auth/callback`;
}
