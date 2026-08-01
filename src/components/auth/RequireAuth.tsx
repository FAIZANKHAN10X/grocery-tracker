"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/components/layout/LoadingState";
import { useAuth } from "@/contexts/AuthProvider";

/**
 * Client-side guard: no session → login. Middleware is the primary gate;
 * this prevents flash of protected UI when cookies lag.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-muted">
        <LoadingState label="Checking session…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-muted">
        <LoadingState label="Redirecting to sign in…" />
      </div>
    );
  }

  return <>{children}</>;
}
