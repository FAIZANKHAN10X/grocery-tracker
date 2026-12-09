import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isUserAllowed } from "@/lib/auth/allowlist";
import {
  logPerf,
  perfEnabled,
  perfNow,
  serverTiming,
} from "@/lib/perf";
import { getEnvSupabaseConfig } from "./config";

type PendingCookie = {
  name: string;
  value: string;
  options?: Parameters<
    ReturnType<typeof NextResponse.next>["cookies"]["set"]
  >[2];
};

/** Refresh auth session cookies and enforce route protection. */
export async function updateSession(request: NextRequest) {
  const requestStart = perfNow();
  const path = request.nextUrl.pathname;

  let supabaseResponse = NextResponse.next({
    request,
  });
  const pendingCookies: PendingCookie[] = [];

  const { url, anonKey } = getEnvSupabaseConfig();

  if (!url || !anonKey) {
    if (perfEnabled()) {
      supabaseResponse.headers.set(
        "Server-Timing",
        serverTiming("middleware", perfNow() - requestStart),
      );
      logPerf("middleware.total", requestStart, { path, status: 200, auth: "unconfigured" });
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          pendingCookies.push({ name, value, options });
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        pendingCookies.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh session if needed; validates JWT with Auth server.
  const authStart = perfNow();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  const authDur = perfNow() - authStart;
  logPerf("middleware.auth", authStart, { path });

  // A missing session is normal for a first visit. Any other auth failure
  // (invalid/expired refresh token, revoked session) must clear stale auth
  // cookies so the browser cannot keep presenting a dead session.
  const expired = Boolean(
    !user && authError && authError.name !== "AuthSessionMissingError",
  );
  if (expired) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Cookie clearing is best-effort; the redirect below still fails closed.
    }
  }

  /**
   * Attach timing and any refreshed/cleared auth cookies to whichever
   * response leaves the proxy. Metrics only — no cookies, tokens, user ids
   * or emails in the timing header.
   */
  const finish = (response: NextResponse) => {
    pendingCookies.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options);
    });

    if (perfEnabled()) {
      response.headers.set(
        "Server-Timing",
        [
          serverTiming("middleware", perfNow() - requestStart),
          serverTiming("auth", authDur),
        ].join(", "),
      );
      logPerf("middleware.total", requestStart, {
        path,
        status: response.status,
      });
    }
    return response;
  };

  const isPublic =
    path === "/login" ||
    path.startsWith("/auth/") ||
    path === "/blocked" ||
    path === "/offline" ||
    path === "/version" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path.startsWith("/icons/") ||
    path.startsWith("/favicon");

  if (!user && !isPublic) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/login";
    redirect.search = expired ? "?reason=expired" : "";
    return finish(NextResponse.redirect(redirect));
  }

  if (user) {
    // Server-side identity gate: authenticated users not on the
    // allowlist never reach application pages (RLS still protects data).
    if (!isUserAllowed(user)) {
      if (!isPublic) {
        const redirect = request.nextUrl.clone();
        redirect.pathname = "/blocked";
        redirect.search = "";
        return finish(NextResponse.redirect(redirect));
      }
    } else if (path === "/login") {
      const redirect = request.nextUrl.clone();
      redirect.pathname = "/";
      redirect.search = "";
      return finish(NextResponse.redirect(redirect));
    }
  }

  return finish(supabaseResponse);
}
