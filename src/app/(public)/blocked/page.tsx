"use client";

import { useState, type ReactNode } from "react";
import {
  BarChart3,
  Cloud,
  HandCoins,
  History,
  LogOut,
  MessageCircle,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";
import { Card } from "@/components/ui";
import { useAuth } from "@/contexts/AuthProvider";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const WHATSAPP_URL = `https://wa.me/917895984207?text=${encodeURIComponent(
  "Hey, I'd like to get access to Grocery Tracker for $9/month.",
)}`;

const FEATURES: { icon: ReactNode; title: string; description: string }[] = [
  {
    icon: <Receipt />,
    title: "Receipt-style tracking",
    description: "Log every trip with items, quantities, and unit prices.",
  },
  {
    icon: <HandCoins />,
    title: "Payments & balances",
    description:
      "Record part-payments and see exactly what you still owe per trip.",
  },
  {
    icon: <History />,
    title: "Organized history",
    description:
      "Search purchases and filter them by date, store, or status.",
  },
  {
    icon: <BarChart3 />,
    title: "Clear overview",
    description:
      "A calm dashboard sums up spending, credit, and recent trips.",
  },
  {
    icon: <Cloud />,
    title: "Cloud access",
    description:
      "Installable on your phone. Sign in anywhere and pick up where you left off.",
  },
  {
    icon: <ShieldCheck />,
    title: "Private by design",
    description:
      "Your account sees only its own data, protected at the database level.",
  },
];

function WhatsAppCta() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-line bg-surface px-5 shadow-[var(--shadow-card)] transition-colors duration-150 hover:bg-surface-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#25D366]/15 text-[#128c4a]"
      >
        <MessageCircle className="size-4" strokeWidth={2.5} />
      </span>
      <span className="text-sm font-semibold text-ink sm:text-base">
        Message on WhatsApp
      </span>
    </a>
  );
}

export default function BlockedPage() {
  useDocumentTitle("Get access");
  const { user } = useAuth();
  const email = user?.email;

  return (
    <main className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-lg items-center gap-2.5 px-4 pt-safe pt-4">
        <BrandMark className="size-9 drop-shadow-sm" />
        <p className="text-[15px] font-bold tracking-tight text-ink">
          Grocery Tracker
        </p>
      </header>

      <div className="animate-slide-up mx-auto w-full max-w-lg px-4 pb-12">
        {/* Hero */}
        <section className="pt-8 text-left sm:pt-12">
          <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
            Want to use Grocery&nbsp;Tracker?
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">
            Keep your grocery shopping, purchases, spending, and payment
            history organized in one simple place.
          </p>

          <p className="money-display mt-6 text-4xl text-ink sm:text-5xl">
            $9
            <span className="ml-1 align-middle text-base font-semibold tracking-normal text-ink-muted">
              / month
            </span>
          </p>

          <div className="mt-5">
            <WhatsAppCta />
          </div>
          <p className="mt-2.5 text-xs leading-5 text-ink-subtle">
            Access is currently approval-only. Message me on WhatsApp and
            I&apos;ll get your account approved and help you get started.
          </p>
        </section>

        {/* Features */}
        <section className="mt-10">
          <h2 className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            What you get
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
            {FEATURES.map((feature) => (
              <Card key={feature.title} padding="sm" className="text-left">
                <span className="flex size-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <span className="[&_svg]:size-4">{feature.icon}</span>
                </span>
                <p className="mt-2.5 text-sm font-semibold text-ink">
                  {feature.title}
                </p>
                <p className="mt-1 text-xs leading-5 text-ink-muted">
                  {feature.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section className="mt-10">
          <h2 className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            Pricing
          </h2>
          <Card className="flex items-center justify-between gap-4 text-left">
            <div>
              <p className="text-sm font-semibold text-ink">Grocery Tracker</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Approval-only access. One private account.
              </p>
            </div>
            <p className="money-display shrink-0 text-3xl text-ink">
              $9
              <span className="align-middle text-xs font-semibold tracking-normal text-ink-muted">
                {" "}
                / mo
              </span>
            </p>
          </Card>
        </section>

        {/* Final CTA */}
        <section className="mt-10 space-y-2.5 text-left">
          <WhatsAppCta />
          <p className="px-1 text-xs leading-5 text-ink-subtle">
            Approval is handled manually, usually with a quick chat.
          </p>
        </section>

        {/* Wrong-account exit */}
        <section className="mt-10 border-t border-line pt-5 text-center">
          <p className="text-xs leading-5 text-ink-subtle">
            {email ? (
              <>
                Signed in as{" "}
                <span className="font-medium text-ink-muted">{email}</span>.
                This account is not approved yet.
              </>
            ) : (
              "The signed-in Google account is not approved yet."
            )}
          </p>
          <SignOutLink />
        </section>
      </div>
    </main>
  );
}

function SignOutLink() {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { localCleared } = await signOut();
      if (localCleared) {
        // Full navigation clears the Router Cache along with session data.
        window.location.replace("/login");
        return;
      }
      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={busy}
      className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-ink-muted transition-colors hover:text-danger disabled:opacity-60"
    >
      <LogOut className="size-3.5" aria-hidden />
      {busy
        ? "Signing out…"
        : failed
          ? "Sign-out failed — try again"
          : "Sign out and use another account"}
    </button>
  );
}
