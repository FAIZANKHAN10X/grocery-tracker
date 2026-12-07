import { useEffect, useId, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button, Input, Select } from "@/components/ui";
import { updatePurchaseAction } from "@/app/actions/purchases";
import { invalidateFinancialCaches } from "@/lib/session-cache";
import type { PurchaseWithStore, Store } from "@/types";

/**
 * Mobile-first bottom sheet for editing purchase meta.
 * Remounts form when opened so fields reset without setState-in-effect.
 */
export function EditPurchaseSheet({
  open,
  purchase,
  stores,
  onClose,
  onSuccess,
}: {
  open: boolean;
  purchase: PurchaseWithStore;
  stores: Store[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  if (!open) return null;

  return (
    <EditPurchaseSheetForm
      key={purchase.id}
      purchase={purchase}
      stores={stores}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function EditPurchaseSheetForm({
  purchase,
  stores,
  onClose,
  onSuccess,
}: {
  purchase: PurchaseWithStore;
  stores: Store[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const titleId = useId();
  const [date, setDate] = useState(purchase.date);
  const [storeId, setStoreId] = useState(purchase.storeId ?? "");
  const [notes, setNotes] = useState(purchase.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape and backdrop close are blocked mid-submit so an in-flight save
  // can never be dismissed as if it were cancelled.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const requestClose = () => {
    if (!submitting) onClose();
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!date) {
      setError("Pick a purchase date.");
      return;
    }

    setSubmitting(true);

    const result = await updatePurchaseAction(purchase.id, {
      date,
      storeId: storeId === "" ? null : storeId,
      notes: notes.trim() === "" ? null : notes,
    });

    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    invalidateFinancialCaches();
    onSuccess();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-overlay"
        aria-label="Close"
        onClick={requestClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-slide-up relative z-10 w-full max-w-lg rounded-t-[var(--radius-2xl)] bg-surface p-4 shadow-[var(--shadow-float)] sm:rounded-[var(--radius-xl)] sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            Edit purchase
          </h2>
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken"
            aria-label="Close"
            onClick={requestClose}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
          <Input
            label="Date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Select
            label="Store"
            name="storeId"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          >
            <option value="">No store</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Input
            label="Notes"
            name="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional"
          />

          {error ? (
            <p
              className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
