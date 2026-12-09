"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  getUpdateSnapshot,
  markUpdateApplying,
  subscribeUpdateState,
  UPDATE_RELOAD_FLAG,
} from "@/lib/pwa/update-state";

const BUSY_SELECTOR = [
  'form[aria-busy="true"]',
  '[role="dialog"][aria-busy="true"]',
  '[role="alertdialog"][aria-busy="true"]',
].join(",");

/**
 * Minimal update notice for the installed app.
 *
 * There is deliberately no automatic reload. A reload can only happen after
 * the user taps here, so an in-flight purchase, payment or edit can never be
 * interrupted by a deployment. The busy guard covers the same-tap race.
 */
export function UpdateBanner() {
  const snapshot = useSyncExternalStore(
    subscribeUpdateState,
    getUpdateSnapshot,
    getUpdateSnapshot,
  );
  const online = useOnlineStatus();
  const [notice, setNotice] = useState<string | null>(null);

  // A guard message is transient: it must not linger after the form closes or
  // the banner is hidden and shown again.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (snapshot.status === "idle" || !online) return null;

  const applying = snapshot.status === "applying";

  async function applyUpdate() {
    if (applying) return;

    if (document.querySelector(BUSY_SELECTOR)) {
      setNotice("Finish saving first, then reload.");
      return;
    }

    setNotice(null);
    markUpdateApplying();

    try {
      window.sessionStorage.setItem(UPDATE_RELOAD_FLAG, "1");
    } catch {
      // Private mode: the controller-change reload still runs; only the
      // cross-reload guard flag is unavailable.
    }

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
        // Activation normally fires controllerchange and reloads. If it does
        // not, retry once rather than leaving the button stuck on "Updating…".
        window.setTimeout(() => window.location.reload(), 4_000);
        return;
      }
    } catch {
      // Fall through to a plain reload.
    }

    window.location.reload();
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-200 bg-brand-50 px-3 py-2 text-brand-800">
      <p
        role="status"
        aria-live="polite"
        className="min-w-0 flex-1 text-xs font-medium"
      >
        {notice ?? "A new version is ready. Reloading discards unsaved changes."}
      </p>
      <button
        type="button"
        onClick={() => void applyUpdate()}
        disabled={applying}
        className="tap inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-brand-600 px-4 text-xs font-semibold text-on-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-70"
      >
        {applying ? "Updating…" : "Reload"}
      </button>
    </div>
  );
}
