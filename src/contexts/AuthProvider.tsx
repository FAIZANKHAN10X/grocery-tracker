"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  createAuthBrowserClient,
  createClient,
  getAuthCallbackUrl,
} from "@/lib/supabase";

/**
 * Sign-out outcome. `localCleared` means this device no longer holds a
 * session (verified, not assumed); `remoteRevoked` means the server-side
 * token revocation succeeded too. A device can be locally signed out while
 * remote revocation fails (offline, 5xx) — that is not a failure to hide.
 */
export type SignOutResult = {
  localCleared: boolean;
  remoteRevoked: boolean;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<{ ok: true } | { ok: false; error: string }>;
  signOut: () => Promise<SignOutResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setSession(data.session);
        setLoading(false);
      })
      .catch(() => {
        // A transient failure must never leave the app stuck on
        // "Checking session…" — onAuthStateChange recovers later.
        if (cancelled) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    // Use env-project browser client so PKCE verifier cookies match
    // middleware + /auth/callback route handler.
    const authClient = createAuthBrowserClient();
    const { error } = await authClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: getAuthCallbackUrl(),
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  }, []);

  const signOut = useCallback(async (): Promise<SignOutResult> => {
    const supabase = createClient();

    // Global sign-out revokes server-side and clears this device. Supabase
    // 2.120 keeps the local session when that request fails, so a failure
    // here must not be reported as success.
    let remoteRevoked = false;
    try {
      const { error } = await supabase.auth.signOut();
      remoteRevoked = !error;
    } catch {
      remoteRevoked = false;
    }

    if (!remoteRevoked) {
      // Local scope removes this device's session before the revoke request,
      // so it still works offline. Any error here surfaces via verification.
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Handled by the verification step below.
      }
    }

    // Verify instead of assuming: only treat sign-out as complete when the
    // client can no longer see a session. Never clear React state on faith.
    let localCleared = false;
    try {
      const { data } = await supabase.auth.getSession();
      localCleared = data.session === null;
    } catch {
      localCleared = false;
    }

    if (localCleared) {
      setSession(null);
    }

    return { localCleared, remoteRevoked };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signInWithGoogle,
      signOut,
    }),
    [session, loading, signInWithGoogle, signOut],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
