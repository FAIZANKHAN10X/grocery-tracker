"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  createAuthBrowserClient,
  createClient,
  getAuthCallbackUrl,
} from "@/lib/supabase";
import { clearSessionCache } from "@/lib/session-cache";

/**
 * Minimal identity the server has already authenticated and authorised.
 * Deliberately excludes tokens, refresh state and the full session object.
 */
export type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
};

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
  user: AuthUser | null;
  /** True only while a public (unseeded) provider resolves its first session. */
  loading: boolean;
  /** True once the browser session has been read (or the read failed). */
  ready: boolean;
  signInWithGoogle: () => Promise<{ ok: true } | { ok: false; error: string }>;
  signOut: () => Promise<SignOutResult>;
  /** Clear this device's session without calling the network (revocation path). */
  clearLocalSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthUser | null;
}) {
  const seeded = initialUser !== null;
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  // A seeded provider renders immediately: the server already authorised
  // this request. `ready` tracks background session hydration separately.
  const [loading, setLoading] = useState(!seeded);
  const [ready, setReady] = useState(false);
  // Cached screen data belongs to one identity. Any change clears it.
  const currentUserId = useRef<string | null>(initialUser?.id ?? null);

  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (currentUserId.current === nextUserId) return;
    currentUserId.current = nextUserId;
    clearSessionCache();
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setLoading(false);
        setReady(true);
      })
      .catch(() => {
        // A transient failure must not leave a seeded app stuck. Keep the
        // server-authorised identity; onAuthStateChange can correct it later.
        if (cancelled) return;
        setLoading(false);
        setReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (cancelled) return;
      setSession(next);
      setUser(next?.user ?? null);
      setLoading(false);
      setReady(true);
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

  const clearLocalSession = useCallback(async () => {
    const supabase = createClient();
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // State is still cleared below; the next server request fails closed.
    }
    clearSessionCache();
    setSession(null);
    setUser(null);
    setReady(true);
  }, []);

  const signOut = useCallback(async (): Promise<SignOutResult> => {
    const supabase = createClient();

    // Prefer a server-side sign-out so the auth cookies are cleared on the
    // response as well as the remote session being revoked. The browser
    // client remains the fallback for offline/route failures.
    let serverResponded = false;
    let remoteRevoked = false;
    try {
      const response = await fetch("/auth/signout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });
      if (response.ok) {
        serverResponded = true;
        const body = (await response.json().catch(() => null)) as {
          remoteRevoked?: boolean;
        } | null;
        remoteRevoked = Boolean(body?.remoteRevoked);
      }
    } catch {
      serverResponded = false;
    }

    if (!serverResponded) {
      // Direct browser fallback. Global scope revokes server-side and clears
      // this device; Supabase keeps the local session when that fails.
      try {
        const { error } = await supabase.auth.signOut();
        remoteRevoked = !error;
      } catch {
        remoteRevoked = false;
      }
    }

    if (!serverResponded || !remoteRevoked) {
      // Local scope removes this device's session even when revocation fails.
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
      clearSessionCache();
      setSession(null);
      setUser(null);
    }

    return { localCleared, remoteRevoked };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      loading,
      ready,
      signInWithGoogle,
      signOut,
      clearLocalSession,
    }),
    [
      session,
      user,
      loading,
      ready,
      signInWithGoogle,
      signOut,
      clearLocalSession,
    ],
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
