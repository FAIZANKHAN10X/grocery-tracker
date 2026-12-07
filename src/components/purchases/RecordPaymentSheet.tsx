import { useEffect, useId, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { format } from "date-fns";
import { Button, Input } from "@/components/ui";
import { createPaymentAction } from "@/app/actions/payments";
import { invalidateFinancialCaches } from "@/lib/session-cache";
import { formatCurrency } from "@/utils/format";

/**
 * Mobile-first bottom sheet for recording a payment against one purchase.
 * Remounts form when opened so fields reset without setState-in-effect.
 * Business rules (balance, status) live in the service layer.
 */
export function RecordPaymentSheet({
  open,
  purchaseId,
  remainingBalance,
  onClose,
  onSuccess,
}: {
  open: boolean;
  purchaseId: string;
  remainingBalance: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  if (!open) return null;

  return (
    <RecordPaymentSheetForm
      key={`${purchaseId}:${remainingBalance}`}
      purchaseId={purchaseId}
      remainingBalance={remainingBalance}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function RecordPaymentSheetForm({
  purchaseId,
  remainingBalance,
  onClose,
  onSuccess,
}: {
  purchaseId: string;
  remainingBalance: number;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const titleId = useId();
  const [amount, setAmount] = useState(String(remainingBalance));
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape and backdrop close are blocked mid-submit so an in-flight
  // payment can never be dismissed as if it were cancelled.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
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

    if (!amount.trim() || Number.isNaN(Number(amount))) {
      setError("Enter the payment amount.");
      return;
    }
    if (!date) {
      setError("Pick a payment date.");
      return;
    }

    setSubmitting(true);

    const result = await createPaymentAction({
      purchaseId,
      amount: Number(amount),
      date,
      note: note || undefined,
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
        aria-label="Close payment form"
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
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              Record payment
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">
              Remaining {formatCurrency(remainingBalance)}
            </p>
          </div>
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
            label="Amount (₹)"
            name="amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            hint={`Max ${formatCurrency(remainingBalance)}`}
          />
          <Input
            label="Payment date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label="Notes"
            name="note"
            placeholder="Optional"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {error ? (
            <p
              className="rounded-[var(--radius-md)] bg-danger-soft px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-1 grid grid-cols-2 gap-2">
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
              {submitting ? "Saving…" : "Save payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
