import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getAllowedUserEmails,
  getAllowedUserIds,
  getEnvSupabaseConfig,
} from "./config";

/**
 * Private-app gate: an authenticated user may proceed only when their id
 * or email appears in the allowlists. With both envs unset the gate is
 * disabled (local dev), loudly noted in server logs.
 */
function isUserAllowed(user: { id: string; email?: string | null }): boolean {
  const ids = getAllowedUserIds();
  const emails = getAllowedUserEmails();

  if (ids.length === 0 && emails.length === 0) {
    console.warn(
      "[auth] ALLOWED_USER_IDS / ALLOWED_USER_EMAILS unset; private-app gate is disabled.",
    );
    return true;
  }

  if (ids.includes(user.id)) return true;
  const email = user.email?.toLowerCase();
  return Boolean(email && emails.includes(email));
}

/** Refresh auth session cookies and enforce route protection. */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const { url, anonKey } = getEnvSupabaseConfig();

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh session if needed; validates JWT with Auth server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic =
    path === "/login" ||
    path.startsWith("/auth/") ||
    path === "/blocked" ||
    path === "/offline" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path.startsWith("/icons/") ||
    path.startsWith("/favicon");

  if (!user && !isPublic) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    redirect.search = "";
    return NextResponse.redirect(redirect);
  }

  if (user) {
    // Server-side identity gate: authenticated users not on the
    // allowlist never reach application pages (RLS still protects data).
    if (!isUserAllowed(user)) {
      if (!isPublic) {
        const redirect = request.nextUrl.clone();
        redirect.pathname = "/blocked";
        redirect.search = "";
        return NextResponse.redirect(redirect);
      }
    } else if (path === "/login") {
      const redirect = request.nextUrl.clone();
      redirect.pathname = "/";
      redirect.search = "";
      return NextResponse.redirect(redirect);
    }
  }

  return supabaseResponse;
}
