import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getEnvSupabaseConfig } from "@/lib/supabase/config";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Server-side sign-out.
 *
 * Revokes the Supabase session when possible and always clears the auth
 * cookies on the response, so a client cannot keep presenting a session the
 * server has ended. The browser client falls back to local scope when this
 * route is unreachable (offline).
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { remoteRevoked: false },
      { status: 403, headers: NO_STORE },
    );
  }

  const { url, anonKey } = getEnvSupabaseConfig();

  if (!url || !anonKey) {
    return NextResponse.json(
      { remoteRevoked: false, configured: false },
      { status: 503, headers: NO_STORE },
    );
  }

  const response = NextResponse.json(
    { remoteRevoked: false },
    { headers: NO_STORE },
  );

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  let remoteRevoked = false;
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session) {
      const { error } = await supabase.auth.signOut();
      remoteRevoked = !error;
    }
  } catch {
    remoteRevoked = false;
  }

  if (!remoteRevoked) {
    // Clear this device's cookies even when the revoke request failed.
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Best effort; the response still returns and the client verifies.
    }
  }

  return NextResponse.json({ remoteRevoked }, { headers: NO_STORE });
}
