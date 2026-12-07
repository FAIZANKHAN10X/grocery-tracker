"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthProvider";
import { clearSessionCache } from "@/lib/session-cache";

const SESSION_CHECK_INTERVAL_MS = 60_000;

/**
 * Non-blocking client session boundary.
 *
 * The server has already authenticated and authorised this render, so
 * children paint immediately. This component only reacts to later session
 * loss: sign-out, failed refresh, or revoked allowlist access.
 */
export function SessionBoundary({ children }: { children: ReactNode }) {
  const { user, ready, clearLocalSession } = useAuth();
  const router = useRouter();
  const lastCheck = useRef(0);

  useEffect(() => {
    if (ready && !user) {
      router.replace("/login");
    }
  }, [ready, user, router]);

  useEffect(() => {
    if (!ready || !user) return;

    // The server just authorised this render; wait before the first re-check.
    lastCheck.current = Date.now();
    let cancelled = false;

    async function checkSession() {
      if (cancelled || document.visibilityState !== "visible") return;

      const now = Date.now();
      if (now - lastCheck.current < SESSION_CHECK_INTERVAL_MS) return;
      lastCheck.current = now;

      try {
        const response = await fetch("/auth/session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) return;

        const body = (await response.json().catch(() => null)) as {
          status?: "allowed" | "unauthenticated" | "blocked";
        } | null;
        if (cancelled || !body?.status) return;

        if (body.status === "unauthenticated") {
          await clearLocalSession();
          // Drop any Router Cache entries for protected routes too.
          window.location.replace("/login");
        } else if (body.status === "blocked") {
          // Keep the signed-in session so /blocked can explain the account,
          // but remove the protected UI and cached data immediately.
          clearSessionCache();
          window.location.replace("/blocked");
        }
      } catch {
        // Network failure: keep the server-authorised render. The next
        // document request or focus check will re-validate.
      }
    }

    const onFocus = () => {
      void checkSession();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void checkSession();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [ready, user, router, clearLocalSession]);

  // Never render protected UI without an identity. A seeded provider has one
  // on the first render, so this does not block server-rendered content.
  if (!user) return null;

  return <>{children}</>;
}
