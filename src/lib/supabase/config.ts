/**
 * Supabase URL/anon-key resolution — environment variables are the sole
 * source of truth. There is intentionally no localStorage/project override;
 * never use service_role here.
 */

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

/** Environment defaults (browser client, middleware, OAuth callback). */
export function getEnvSupabaseConfig(): SupabaseConfig {
  return {
    url: readEnvUrl() ?? "",
    anonKey: readEnvAnonKey() ?? "",
  };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getEnvSupabaseConfig();
  return Boolean(url && anonKey);
}

/**
 * Private-app gate allowlists (server-side only; see .env.example).
 * Empty lists mean the gate is not configured and access is unrestricted.
 */
export function getAllowedUserIds(): string[] {
  return (process.env.ALLOWED_USER_IDS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function getAllowedUserEmails(): string[] {
  return (process.env.ALLOWED_USER_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

/** Host portion of the configured project URL, or null when unset/invalid. */
export function getConfiguredProjectHost(): string | null {
  const { url } = getEnvSupabaseConfig();
  if (!url) return null;
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

/** OAuth redirect target (allow-list in Supabase Auth → URL configuration). */
export function getAuthCallbackUrl(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/auth/callback`;
}
