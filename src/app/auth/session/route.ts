import { NextResponse } from "next/server";
import { isUserAllowed } from "@/lib/auth/allowlist";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

type SessionStatus = "allowed" | "unauthenticated" | "blocked";

function statusResponse(status: SessionStatus) {
  return NextResponse.json({ status }, { headers: NO_STORE });
}

/**
 * Lightweight client revalidation endpoint.
 *
 * Returns only a status enum — never a user id, email, token or timing.
 * Used by SessionBoundary on focus so revoked access does not leave stale
 * protected content on screen indefinitely.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return statusResponse("unauthenticated");
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return statusResponse("unauthenticated");
    if (!isUserAllowed(user)) return statusResponse("blocked");
    return statusResponse("allowed");
  } catch {
    return statusResponse("unauthenticated");
  }
}
