import Link from "next/link";
import type { AppHref } from "@/types/routes";
import { Check, ChevronRight, ReceiptText, ShoppingBag } from "lucide-react";
import type { Purchase, PurchaseWithStore } from "@/types";
import { Money, StatusBadge } from "@/components/ui";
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
 * Pass `selectable` + `onToggleSelect` for multi-select mode (ledger bulk
 * clear): the row becomes a toggle and navigation is suspended.
 */
export function PurchaseListItem({
  purchase,
  variant = "default",
  className,
  to,
  selectable = false,
  selected = false,
  onToggleSelect,
}: {
  purchase: PurchaseRow;
  variant?: "default" | "ledger" | "detail";
  className?: string;
  to?: AppHref;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const title = purchaseLabel(purchase);

  const body =
    variant === "ledger" ? (
      <>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-ink">
              {title}
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-muted">
              {metaLine(purchase)}
            </p>
            <p className="mt-1 truncate text-xs text-ink-subtle">
              {itemsPreview(purchase.items)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <Money
              amount={purchase.balanceRemaining}
              splitDecimals={false}
              className="text-[15px] font-semibold text-warning"
            />
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
              left
            </p>
            <div className="mt-1.5 flex justify-end">
              <StatusBadge status={purchase.status} />
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-muted">
          <span>
            Total{" "}
            <span className="font-medium tabular-nums text-ink">
              {formatCurrency(purchase.totalAmount)}
            </span>
          </span>
          <span aria-hidden className="text-line-strong">
            ·
          </span>
          <span>
            Paid{" "}
            <span className="font-medium tabular-nums text-ink">
              {formatCurrency(purchase.amountPaid)}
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
          <p className="truncate text-[15px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            {metaLine(purchase)}
          </p>
          <p className="mt-1.5 truncate text-xs text-ink-subtle">
            {itemsPreview(purchase.items)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <Money
            amount={purchase.totalAmount}
            splitDecimals={false}
            className="text-[15px] font-semibold text-ink"
          />
          <div className="mt-1 flex justify-end">
            <StatusBadge status={purchase.status} />
          </div>
          {purchase.balanceRemaining > 0 ? (
            <p className="mt-1 text-[11px] font-medium tabular-nums text-warning">
              Left {formatCurrency(purchase.balanceRemaining)}
            </p>
          ) : null}
        </div>
      </div>
    );

  const pad = "px-4 py-3.5 text-left";
  const Icon = variant === "ledger" ? ReceiptText : ShoppingBag;

  if (selectable && onToggleSelect) {
    return (
      <li className={className}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={onToggleSelect}
          className={cn(
            "velto-list-select flex w-full items-start gap-3 transition-colors active:duration-[60ms] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 hover:bg-surface-muted active:bg-surface-sunken",
            pad,
          )}
        >
          <span
            aria-hidden
            className={cn(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-150",
              selected
                ? "border-brand-600 bg-brand-600 text-on-brand"
                : "border-line-strong bg-surface",
            )}
          >
            {selected ? (
              <Check className="animate-check size-3.5" strokeWidth={3} />
            ) : null}
          </span>
          <div className="min-w-0 flex-1">{body}</div>
        </button>
      </li>
    );
  }

  if (to) {
    return (
      <li className={className}>
        <Link
          href={to}
          className={cn(
            "velto-list-link transition-colors active:duration-[60ms] hover:bg-surface-muted active:bg-surface-sunken",
            pad,
          )}
        >
          <span className="velto-tile" aria-hidden><Icon size={18} strokeWidth={1.6} /></span>
          <div className="min-w-0 flex-1">{body}</div>
          <ChevronRight className="shrink-0 text-ink-subtle" size={15} strokeWidth={1.5} aria-hidden />
        </Link>
      </li>
    );
  }

  return <li className={cn(pad, className)}>{body}</li>;
}
