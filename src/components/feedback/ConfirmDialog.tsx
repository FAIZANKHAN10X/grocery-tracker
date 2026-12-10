"use client";

import { useId } from "react";
import { Check, Trash2 } from "lucide-react";
import { Button, Overlay } from "@/components/ui";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const titleId = useId();

  return (
    <Overlay
      open={open}
      onClose={onClose}
      dismissible={!busy}
      busy={busy}
      role="alertdialog"
      labelledBy={titleId}
      backdropLabel="Dismiss"
      rootClassName="sm:items-center sm:p-6"
      panelClassName="w-full max-w-md animate-slide-up rounded-t-[var(--radius-2xl)] bg-surface p-5 shadow-[var(--shadow-float)] sm:rounded-[var(--radius-xl)] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      <span className={`velto-tile mb-3 ${danger ? "bg-danger-soft text-danger" : ""}`} aria-hidden>
        {danger ? <Trash2 size={19} strokeWidth={1.6} /> : <Check size={19} strokeWidth={1.6} />}
      </span>
      <h2 id={titleId} className="text-lg font-semibold text-ink">
        {title}
      </h2>
      {description ? (
        <p className="mt-2 text-sm text-ink-muted leading-relaxed">
          {description}
        </p>
      ) : null}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          fullWidth
          disabled={busy}
          onClick={onClose}
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={danger ? "danger" : "primary"}
          fullWidth
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Working…" : confirmLabel}
        </Button>
      </div>
    </Overlay>
  );
}
