"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { claimUnownedData, hasUnownedData } from "@/services";
import { useAuth } from "@/contexts/AuthProvider";

/**
 * One-time prompt after login when the DB still has rows with null user_id.
 * Does not auto-assign; user must confirm.
 */
export function ClaimUnownedDataDialog() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!ready || !user || checked) return;
    let cancelled = false;

    void hasUnownedData().then((result) => {
      if (cancelled) return;
      setChecked(true);
      if (result.ok && result.data) {
        setOpen(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [ready, user, checked]);

  async function handleAssign() {
    setBusy(true);
    setError(null);
    const result = await claimUnownedData();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
  }

  function handleCancel() {
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-overlay" aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="claim-unowned-title"
        className="relative z-10 w-full max-w-md animate-slide-up rounded-t-[var(--radius-2xl)] bg-surface p-5 shadow-[var(--shadow-float)] sm:rounded-[var(--radius-xl)] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <h2
          id="claim-unowned-title"
          className="text-lg font-semibold text-ink"
        >
          This database contains unowned data
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Would you like to assign all existing data to your account?
        </p>
        {error ? (
          <p
            className="mt-3 rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="secondary"
            fullWidth
            disabled={busy}
            onClick={handleCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            fullWidth
            disabled={busy}
            onClick={() => void handleAssign()}
          >
            {busy ? "Assigning…" : "Assign Data"}
          </Button>
        </div>
      </div>
    </div>
  );
}
