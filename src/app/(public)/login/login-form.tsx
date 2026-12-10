"use client";

import { ShoppingBasket } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui";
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
      <main className="velto-theme velto-public grid place-items-center">
        <p className="text-sm text-ink-muted">Loading…</p>
      </main>
    );
  }

  return (
    <main className="velto-theme velto-public">
      <div className="velto-public-frame">
        <p className="velto-public-brand">
          <span className="velto-brand-icon"><ShoppingBasket size={18} strokeWidth={1.65} aria-hidden /></span>
          Grocery Tracker
        </p>
        <div className="velto-public-grid">
          <section className="velto-forest velto-public-hero">
            <h1>Your groceries, in view.</h1>
            <p className="velto-minor max-w-sm text-sm leading-relaxed">
              Track purchases, see what you owe, and keep your payments in one place.
            </p>
          </section>
          <section className="velto-public-paper" aria-labelledby="sign-in-title">
            <h2 id="sign-in-title" className="text-[23px] font-semibold tracking-tight text-ink">Sign in</h2>
            <p className="mt-2 mb-5 text-sm leading-relaxed text-ink-muted">
              Use your Google account to open your private grocery ledger.
            </p>

            {error ? (
              <p className="mb-4 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}

            <Button
              type="button"
              fullWidth
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="velto-cta gap-3"
            >
              {!busy ? <GoogleIcon className="size-5 shrink-0" /> : null}
              {busy ? "Redirecting…" : "Continue with Google"}
            </Button>
          </section>
        </div>
      </div>
    </main>
  );
}
