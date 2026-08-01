import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getEnvSupabaseConfig } from "./config";

/**
 * Server Supabase client (Server Components, Route Handlers, Server Actions).
 * Reads/writes auth cookies via next/headers.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getEnvSupabaseConfig();

  return createServerClient(
    url || "https://placeholder.supabase.co",
    anonKey || "placeholder-anon-key",
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component without mutable cookies — middleware
            // will refresh the session on the next request.
          }
        },
      },
    },
  );
}
