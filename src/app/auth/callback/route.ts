import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getEnvSupabaseConfig } from "@/lib/supabase/config";

/**
 * OAuth PKCE callback (Route Handler).
 *
 * Exchanges ?code= for a session on the server, reading the code verifier
 * from cookies set by createBrowserClient / createAuthBrowserClient at
 * sign-in, and writing session cookies onto the redirect response.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError =
    searchParams.get("error_description") || searchParams.get("error");

  let next = searchParams.get("next") ?? "/";
  if (!next.startsWith("/")) {
    next = "/";
  }

  if (oauthError) {
    const login = new URL("/login", origin);
    login.searchParams.set("error", oauthError);
    return NextResponse.redirect(login);
  }

  if (!code) {
    const login = new URL("/login", origin);
    login.searchParams.set("error", "Missing auth code. Try signing in again.");
    return NextResponse.redirect(login);
  }

  const { url, anonKey } = getEnvSupabaseConfig();
  if (!url || !anonKey) {
    const login = new URL("/login", origin);
    login.searchParams.set("error", "Supabase env is not configured.");
    return NextResponse.redirect(login);
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const redirectUrl =
    !isLocalEnv && forwardedHost
      ? `https://${forwardedHost}${next}`
      : `${origin}${next}`;

  // Attach session cookies to this response (required for PKCE exchange).
  const redirectTo = NextResponse.redirect(redirectUrl);

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          redirectTo.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    const login = new URL("/login", origin);
    login.searchParams.set("error", error.message);
    return NextResponse.redirect(login);
  }

  return redirectTo;
}
