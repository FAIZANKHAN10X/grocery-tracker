import { Link } from "react-router-dom";
import type { Purchase, PurchaseWithStore } from "@/types";
import { StatusBadge } from "@/components/ui";
import { formatCurrency, formatShortDate } from "@/utils/format";
import {
  itemCountLabel,
  itemsPreview,
  purchaseLabel,
} from "@/utils/purchase";
import { cn } from "@/utils/cn";

type PurchaseRow = Purchase | PurchaseWithStore;

function storeNameOf(p: PurchaseRow): string | undefined {
  return "storeName" in p ? p.storeName : undefined;
}

function metaLine(purchase: PurchaseRow): string {
  const store = storeNameOf(purchase);
  const date = formatShortDate(purchase.date);
  const count = itemCountLabel(purchase.items.length);
  if (store) return `${store} · ${date} · ${count}`;
  return `${date} · ${count}`;
}

/**
 * Receipt-style summary for a purchase session (not a single grocery line).
 * Pass `to` to make the row navigate (e.g. purchase detail).
 */
export function PurchaseListItem({
  purchase,
  variant = "default",
  className,
  to,
}: {
  purchase: PurchaseRow;
  variant?: "default" | "ledger" | "detail";
  className?: string;
  to?: string;
}) {
  const title = purchaseLabel(purchase);

  const body =
    variant === "ledger" ? (
      <>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{title}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{metaLine(purchase)}</p>
            <p className="mt-1 truncate text-xs text-ink-subtle">
              {itemsPreview(purchase.items)}
            </p>
          </div>
          <StatusBadge status={purchase.status} />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
          <span className="text-ink-muted">
            Total{" "}
            <span className="font-medium text-ink">
              {formatCurrency(purchase.totalAmount)}
            </span>
          </span>
          <span className="text-ink-muted">
            Paid{" "}
            <span className="font-medium text-ink">
              {formatCurrency(purchase.amountPaid)}
            </span>
          </span>
          <span className="text-ink-muted">
            Left{" "}
            <span className="font-semibold text-warning">
              {formatCurrency(purchase.balanceRemaining)}
            </span>
          </span>
        </div>
      </>
    ) : variant === "detail" ? (
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 text-left">
          <p className="truncate text-sm font-medium text-ink">{title}</p>
          <p className="text-xs text-ink-muted">
            {formatShortDate(purchase.date)} ·{" "}
            {formatCurrency(purchase.totalAmount)} ·{" "}
            {itemCountLabel(purchase.items.length)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <StatusBadge status={purchase.status} />
          {purchase.balanceRemaining > 0 ? (
            <p className="mt-1 text-xs font-medium text-warning">
              Left {formatCurrency(purchase.balanceRemaining)}
            </p>
          ) : null}
        </div>
      </div>
    ) : (
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs text-ink-muted">{metaLine(purchase)}</p>
          <p className="mt-1.5 truncate text-xs text-ink-subtle">
            {itemsPreview(purchase.items)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold text-ink">
            {formatCurrency(purchase.totalAmount)}
          </p>
          <div className="mt-1 flex justify-end">
            <StatusBadge status={purchase.status} />
          </div>
          {purchase.balanceRemaining > 0 ? (
            <p className="mt-1 text-[11px] font-medium text-warning">
              Left {formatCurrency(purchase.balanceRemaining)}
            </p>
          ) : null}
        </div>
      </div>
    );

  const pad = "px-3 py-3 text-left sm:px-4";

  if (to) {
    return (
      <li className={className}>
        <Link
          to={to}
          className={cn(
            "block transition-colors hover:bg-surface-muted active:bg-slate-100",
            pad,
          )}
        >
          {body}
        </Link>
      </li>
    );
  }

  return <li className={cn(pad, className)}>{body}</li>;
}
