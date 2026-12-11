import type { ReactNode } from "react";
import type { PaymentStatus } from "@/types";
import { cn } from "@/utils/cn";
import { statusLabel } from "@/utils/format";

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "brand"
  | "info";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-sunken text-ink-muted",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  brand: "bg-brand-100 text-brand-800",
  info: "bg-info-soft text-info",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/*
 * Calm-money semantics (docs/DESIGN.md): amber owns credit/balances, green owns
 * settled, red is never used for debt. Credit is the strongest amber treatment
 * (solid fill); partial stays tonal.
 */
const statusClasses: Record<PaymentStatus, string> = {
  paid: "bg-success-soft text-success",
  partial: "bg-warning-soft text-warning",
  credit: "bg-warning text-white dark:text-[#241a06]",
};

export function StatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wide",
        statusClasses[status],
        className,
      )}
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-current opacity-70"
      />
      {statusLabel(status)}
    </span>
  );
}
