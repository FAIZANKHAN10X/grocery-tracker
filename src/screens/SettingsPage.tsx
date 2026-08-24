"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  CreditCard,
  LogOut,
  MessageCircle,
  Store,
} from "lucide-react";
import { Page, PageHeader } from "@/components/ui";
import { AccountHeader } from "@/components/settings/AccountHeader";
import { AppearanceRow } from "@/components/settings/AppearanceRow";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsRow";
import { SupabaseStatusSection } from "@/components/settings/SupabaseStatusSection";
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

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    await signOut();
    router.replace("/login");
  }

  return (
    <SettingsRow
      icon={LogOut}
      danger
      label={busy ? "Signing out…" : "Sign out"}
      description={busy ? undefined : "End the session on this device"}
      onClick={() => void handleSignOut()}
    />
  );
}

export function SettingsPage() {
  useDocumentTitle("Settings");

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
          icon={MessageCircle}
          label="Request a Feature"
          description="Ideas and improvements? Message on WhatsApp"
          externalHref={WHATSAPP_URL}
        />
      </SettingsGroup>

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
          Grocery Tracker · v2.6.0
        </p>
      </footer>
    </Page>
  );
}
