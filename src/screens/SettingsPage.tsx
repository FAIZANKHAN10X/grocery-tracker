"use client";

import { useState } from "react";
import { BarChart3, CreditCard, LogOut, Store } from "lucide-react";
import { Page, ScreenHeader } from "@/components/ui";
import { AccountHeader } from "@/components/settings/AccountHeader";
import { AppearanceRow } from "@/components/settings/AppearanceRow";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsRow";
import { SupabaseStatusSection } from "@/components/settings/SupabaseStatusSection";
import { useAuth } from "@/contexts/AuthProvider";

/** Quiet danger row — sign-out lives at the bottom, per convention. */
function SignOutRow() {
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
        // A full navigation drops the in-memory Router Cache for protected
        // routes as well as the session data cache.
        window.location.replace("/login");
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
  return (
    <Page className="velto-page">
      <ScreenHeader
        title="Settings"
        subtitle="Account, appearance, and connections"
      />

      <div className="velto-split velto-split-balanced">
        <div>
          <AccountHeader />

          <SettingsGroup label="Preferences">
            <AppearanceRow />
          </SettingsGroup>
        </div>
        <div>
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
        </div>
      </div>

      <SettingsGroup label="Account">
        <SignOutRow />
      </SettingsGroup>

      <footer className="space-y-2 px-1 pb-2">
        <p className="text-[11px] font-medium tabular-nums text-ink-subtle">
          Grocery Tracker · v{process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
      </footer>
    </Page>
  );
}
