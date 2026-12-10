import { ArrowDownLeft } from "lucide-react";
import type { Payment, PaymentWithDetails } from "@/types";
import { Money } from "@/components/ui";
import { formatCurrency, formatShortDate } from "@/utils/format";
import { cn } from "@/utils/cn";

type PaymentRow = Payment | PaymentWithDetails;

function hasDetails(p: PaymentRow): p is PaymentWithDetails {
  return "purchaseLabel" in p;
}

export function PaymentListItem({
  payment,
  variant = "detailed",
  showDate = true,
  className,
}: {
  payment: PaymentRow;
  variant?: "detailed" | "simple";
  /** Group headers can carry the date; rows then show store and note only. */
  showDate?: boolean;
  className?: string;
}) {
  if (variant === "simple") {
    return (
      <li
        className={cn(
          "flex items-center justify-between gap-3 px-4 py-3 text-left",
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
  const meta = [
    details?.storeName,
    showDate ? formatShortDate(payment.date) : null,
    payment.note,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      className={cn(
        "velto-payment-row flex items-center gap-3 px-4 py-3.5 text-left",
        className,
      )}
    >
      <span className="velto-tile" aria-hidden><ArrowDownLeft size={18} strokeWidth={1.6} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-ink">
          {details?.purchaseLabel ?? "Payment"}
        </p>
        <p className="mt-0.5 truncate text-xs text-ink-muted">
          {meta || "Payment"}
        </p>
      </div>
      <p className="flex shrink-0 items-baseline gap-0.5 text-[15px] font-semibold text-success">
        <span aria-hidden>−</span>
        <Money amount={payment.amount} splitDecimals={false} />
      </p>
    </li>
  );
}
