"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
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
          description="Ideas and improvements — message on WhatsApp"
          externalHref={WHATSAPP_URL}
        />
      </SettingsGroup>

      <SettingsGroup label="Account">
        <SignOutRow />
      </SettingsGroup>

      <footer className="space-y-1 px-1 pb-2">
        <p className="text-xs leading-5 text-ink-subtle">
          Private by design — your ledger is visible only to your Google
          account.
        </p>
        <p className="text-[11px] font-medium tabular-nums text-ink-subtle">
          Grocery Tracker · v2.4.0
        </p>
      </footer>
    </Page>
  );
}
