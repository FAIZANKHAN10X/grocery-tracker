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
  ShoppingBasket,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthProvider";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  accessContactLabel,
  resolveAccessContactUrl,
} from "@/lib/access-contact";

/**
 * Optional self-hosting hook: set NEXT_PUBLIC_ACCESS_CONTACT_URL to an
 * http(s) or mailto destination to show a contact button here. Unset or
 * invalid values hide the button entirely.
 */
const ACCESS_CONTACT_URL = resolveAccessContactUrl(
  process.env.NEXT_PUBLIC_ACCESS_CONTACT_URL,
);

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

function AccessContactCta() {
  if (!ACCESS_CONTACT_URL) return null;

  return (
    <a
      href={ACCESS_CONTACT_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="velto-cta tap inline-flex min-h-12 w-full items-center justify-center gap-3 px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      <span
        aria-hidden
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600/15 text-brand-700"
      >
        <MessageCircle className="size-4" strokeWidth={2.5} />
      </span>
      <span className="text-sm font-bold">
        {accessContactLabel(ACCESS_CONTACT_URL)}
      </span>
    </a>
  );
}

export default function BlockedPage() {
  useDocumentTitle("Get access");
  const { user } = useAuth();
  const email = user?.email;

  return (
    <main className="velto-theme velto-public">
      <div className="velto-public-frame">
        <p className="velto-public-brand">
          <span className="velto-brand-icon"><ShoppingBasket size={18} strokeWidth={1.65} aria-hidden /></span>
          Grocery Tracker
        </p>

        <div className="velto-public-grid">
          <section className="velto-forest velto-public-hero">
            <h1>Request access</h1>
            <p className="velto-minor max-w-sm text-sm">
              Access to Grocery Tracker is approved individually.
            </p>
            <p className="mt-4 text-sm font-semibold">
              This is a private deployment. Your Google account must be on the
              allowlist before you can use it.
            </p>
          </section>

          <section className="velto-public-paper" aria-labelledby="access-title">
            <h2 id="access-title" className="text-[22px] font-semibold tracking-tight text-ink">Get approved</h2>
            <p className="mt-2 mb-5 text-sm leading-relaxed text-ink-muted">
              Contact the administrator to request access, or ask them to add
              your email address to the allowlist.
            </p>
            <AccessContactCta />

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs leading-5 text-ink-muted">
                {email ? (
                  <>Signed in as <span className="font-semibold text-ink [overflow-wrap:anywhere]">{email}</span>. This account is awaiting approval.</>
                ) : (
                  "The signed-in Google account is awaiting approval."
                )}
              </p>
              <SignOutLink />
            </div>
          </section>
        </div>

        <section className="velto-public-features mt-9" aria-labelledby="access-features-title">
          <h2 id="access-features-title" className="mb-3 text-[21px] font-semibold tracking-tight">What you get</h2>
          <ul className="grid gap-x-9 sm:grid-cols-2">
            {FEATURES.map(feature => (
              <li key={feature.title} className="flex items-start gap-3 border-t border-line py-3.5">
                <span className="velto-tile [&_svg]:size-4" aria-hidden>{feature.icon}</span>
                <div>
                  <p className="text-sm font-semibold">{feature.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{feature.description}</p>
                </div>
              </li>
            ))}
          </ul>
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
