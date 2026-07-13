import type { Payment, PaymentWithDetails } from "@/types";
import { formatCurrency, formatShortDate } from "@/utils/format";
import { cn } from "@/utils/cn";

type PaymentRow = Payment | PaymentWithDetails;

function hasDetails(p: PaymentRow): p is PaymentWithDetails {
  return "purchaseLabel" in p;
}

export function PaymentListItem({
  payment,
  variant = "detailed",
  className,
}: {
  payment: PaymentRow;
  variant?: "detailed" | "simple";
  className?: string;
}) {
  if (variant === "simple") {
    return (
      <li
        className={cn(
          "flex items-center justify-between gap-3 px-3 py-3 text-left sm:px-4",
          className,
        )}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">
            {formatCurrency(payment.amount)}
          </p>
          <p className="text-xs text-ink-muted">
            {formatShortDate(payment.date)}
            {payment.note ? ` · ${payment.note}` : ""}
          </p>
        </div>
      </li>
    );
  }

  const details = hasDetails(payment) ? payment : null;

  return (
    <li
      className={cn(
        "flex items-center justify-between gap-3 px-3 py-3 text-left sm:px-4",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">
          {details?.purchaseLabel ?? "Payment"}
        </p>
        <p className="truncate text-xs text-ink-muted">
          {details?.storeName ? `${details.storeName} · ` : null}
          {formatShortDate(payment.date)}
          {payment.note ? ` · ${payment.note}` : ""}
        </p>
      </div>
      <p className="shrink-0 text-sm font-semibold text-success">
        −{formatCurrency(payment.amount)}
      </p>
    </li>
  );
}
