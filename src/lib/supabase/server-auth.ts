import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { isUserAllowed } from "@/lib/auth/allowlist";
import { createClient } from "./server";

export type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type RequestAuth = {
  supabase: ServerSupabaseClient;
  user: User;
};

/**
 * Request-scoped auth resolution for the server render tree.
 *
 * `cache()` deduplicates calls inside one React Server Component render (the
 * layout and every page in that tree share one `auth.getUser()` round trip).
 * It does not share state with the Next.js proxy, which runs in a separate
 * request context before the RSC render.
 *
 * Fails closed: a missing user or an auth error resolves to `null`, and the
 * caller must deny access.
 */
export const getRequestAuth = cache(async (): Promise<RequestAuth | null> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ? { supabase, user } : null;
  } catch {
    return null;
  }
});

export type AuthDecision =
  | { status: "allowed"; auth: RequestAuth }
  | { status: "unauthenticated" }
  | { status: "blocked" };

/** Pure decision helper, kept separate so the rule is unit-testable. */
export function decideAuth(auth: RequestAuth | null): AuthDecision {
  if (!auth) return { status: "unauthenticated" };
  if (!isUserAllowed(auth.user)) return { status: "blocked" };
  return { status: "allowed", auth };
}

/**
 * Page/layout guard. Every protected page calls this independently; the
 * layout call is not a substitute because layouts persist across client
 * navigation and are not re-executed for each page.
 */
export async function requireAllowedUser(): Promise<RequestAuth> {
  const decision = decideAuth(await getRequestAuth());

  if (decision.status === "unauthenticated") redirect("/login");
  if (decision.status === "blocked") redirect("/blocked");

  return decision.auth;
}

export type ActionAuth =
  | { ok: true; supabase: ServerSupabaseClient; user: User }
  | { ok: false; error: string };

/**
 * Server-action guard. Actions cannot rely on the layout or proxy alone:
 * they are independently invokable endpoints and must deny on their own.
 *
 * Returns a typed error instead of redirecting so callers can surface a
 * normal service failure to the UI.
 */
export async function requireAllowedUserForAction(): Promise<ActionAuth> {
  const decision = decideAuth(await getRequestAuth());

  if (decision.status === "unauthenticated") {
    return { ok: false, error: "Not authenticated. Please sign in again." };
  }

  if (decision.status === "blocked") {
    return {
      ok: false,
      error: "This account is not authorised to use this app.",
    };
  }

  return {
    ok: true,
    supabase: decision.auth.supabase,
    user: decision.auth.user,
  };
}
