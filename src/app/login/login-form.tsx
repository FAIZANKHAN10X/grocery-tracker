"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShoppingBasket } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { useAuth } from "@/contexts/AuthProvider";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function LoginForm() {
  useDocumentTitle("Sign in");
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const error = actionError ?? searchParams.get("error");

  useEffect(() => {
    if (!loading && user) {
      router.replace("/");
    }
  }, [loading, user, router]);

  async function handleGoogle() {
    setActionError(null);
    setBusy(true);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setActionError(result.error);
      setBusy(false);
    }
  }

  if (loading || user) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <p className="text-sm text-ink-muted">Loading…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm animate-pop space-y-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <span className="flex size-16 items-center justify-center rounded-[var(--radius-lg)] bg-brand-700 text-white shadow-[var(--shadow-nav)]">
            <ShoppingBasket className="size-8" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">
              Grocery Tracker
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Track purchases, credit, and payments — signed in securely with
              Google.
            </p>
          </div>
        </div>

        {error ? (
          <p
            className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-left text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <Button
          type="button"
          variant="secondary"
          fullWidth
          disabled={busy}
          onClick={() => void handleGoogle()}
          className="gap-3 bg-surface font-semibold text-ink shadow-sm hover:bg-surface-muted"
        >
          {!busy ? <GoogleIcon className="size-5 shrink-0" /> : null}
          {busy ? "Redirecting…" : "Continue with Google"}
        </Button>
      </Card>
    </main>
  );
}
