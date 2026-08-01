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

const statusTone: Record<PaymentStatus, BadgeTone> = {
  paid: "success",
  partial: "warning",
  credit: "danger",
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
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <Badge tone={statusTone[status]} className={className}>
      {statusLabel(status)}
    </Badge>
  );
}
