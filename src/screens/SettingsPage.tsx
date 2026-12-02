"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  CreditCard,
  LogOut,
  Sparkles,
  Store,
} from "lucide-react";
import { Page, PageHeader } from "@/components/ui";
import { AccountHeader } from "@/components/settings/AccountHeader";
import { AIFunctionsPanel } from "@/components/settings/AIFunctionsPanel";
import { AppearanceRow } from "@/components/settings/AppearanceRow";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsRow";
import { SupabaseStatusSection } from "@/components/settings/SupabaseStatusSection";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { useAuth } from "@/contexts/AuthProvider";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const WHATSAPP_URL = "https://wa.me/917895984207";
const INSTAGRAM_HANDLE = "fznmco";
const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}`;

/**
 * Open the Instagram profile using each platform's native mechanism:
 * Android gets an intent (app when installed, browser_fallback_url
 * otherwise), iOS a universal link (same behavior), desktop the web.
 */
function openInstagramProfile() {
  const ua = navigator.userAgent;
  const isAndroid = /android/i.test(ua);
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (isAndroid) {
    window.location.href =
      `intent://www.instagram.com/${INSTAGRAM_HANDLE}#Intent;` +
      "package=com.instagram.android;scheme=https;" +
      `S.browser_fallback_url=${encodeURIComponent(INSTAGRAM_URL)};end`;
    return;
  }

  if (isIOS) {
    window.location.href = INSTAGRAM_URL;
    return;
  }

  window.open(INSTAGRAM_URL, "_blank", "noopener,noreferrer");
}

/** Quiet danger row — sign-out lives at the bottom, per convention. */
function SignOutRow() {
  const { signOut } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { localCleared } = await signOut();
      if (localCleared) {
        router.replace("/login");
        return;
      }
      // Cookies may still be present; navigating would bounce back to the
      // app, so stay here and tell the user instead of faking success.
      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsRow
      icon={LogOut}
      danger
      label={busy ? "Signing out…" : "Sign out"}
      description={
        failed
          ? "Sign-out failed — try again"
          : busy
            ? undefined
            : "End the session on this device"
      }
      onClick={() => void handleSignOut()}
    />
  );
}

export function SettingsPage() {
  useDocumentTitle("Settings");
  const [aiOpen, setAiOpen] = useState(false);

  return (
    <Page>
      <PageHeader
        title="Settings"
        subtitle="Account, appearance, and connections"
      />

      <AccountHeader />

      <SettingsGroup label="Preferences">
        <AppearanceRow />
      </SettingsGroup>

      <SettingsGroup label="Integrations" unboxed>
        <SupabaseStatusSection />
      </SettingsGroup>

      <SettingsGroup label="Explore">
        <SettingsRow
          icon={CreditCard}
          label="Payments"
          description="What you've paid toward credit"
          href="/payments"
        />
        <SettingsRow
          divider
          icon={Store}
          label="Stores"
          description="Where you shop"
          href="/stores"
        />
        <SettingsRow
          divider
          icon={BarChart3}
          label="Reports"
          description="Spending snapshot"
          href="/reports"
        />
      </SettingsGroup>

      <SettingsGroup label="Support">
        <SettingsRow
          icon={WhatsAppIcon}
          iconBgClassName="bg-black text-white dark:bg-white dark:text-black"
          iconClassName="size-5"
          label="Request a Feature"
          description="message on whatsapp"
          externalHref={WHATSAPP_URL}
        />
        <div className="pt-3">
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="group relative flex w-full items-center gap-3 overflow-hidden rounded-[var(--radius-xl)] border border-brand-200/70 bg-gradient-to-br from-brand-50 via-surface to-brand-50/40 px-4 py-3.5 text-left shadow-[var(--shadow-card)] transition-all hover:border-brand-300 hover:shadow-md active:scale-[0.98]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ink text-surface shadow-sm transition-transform group-hover:scale-[1.03]">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-ink">AI Functions</span>
                <span className="rounded-full bg-brand-700 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-on-brand">
                  New
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">Upcoming intelligence layer</span>
            </span>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-subtle transition-colors group-hover:bg-brand-50 group-hover:text-brand-700">
              <ArrowUpRight className="size-3.5" aria-hidden />
            </span>
          </button>
        </div>
      </SettingsGroup>

      <AIFunctionsPanel open={aiOpen} onClose={() => setAiOpen(false)} />

      <SettingsGroup label="Account">
        <SignOutRow />
      </SettingsGroup>

      <footer className="space-y-2 px-1 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          App by{" "}
          <button
            type="button"
            onClick={openInstagramProfile}
            className="inline-flex items-center gap-0.5 font-bold text-brand-700 transition-colors hover:text-brand-600 dark:hover:text-brand-700"
          >
            FZNMCO
            <ArrowUpRight className="size-3" aria-hidden />
          </button>
        </p>
        <p className="text-[11px] font-medium tabular-nums text-ink-subtle">
          Grocery Tracker · v{process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
      </footer>
    </Page>
  );
}
