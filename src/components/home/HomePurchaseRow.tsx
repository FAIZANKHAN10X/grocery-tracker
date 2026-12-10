import Link from "next/link";
import { ChevronRight, ReceiptText, ShoppingBag } from "lucide-react";
import { Money } from "@/components/ui/Money";
import type { PurchaseWithStore } from "@/types";
import { formatShortDate } from "@/utils/format";
import { itemCountLabel, itemsPreview, purchaseLabel } from "@/utils/purchase";

const statusLabels = { paid: "Paid", partial: "Partial", credit: "Credit" } as const;

export function HomePurchaseRow({
  purchase,
  showBalance = false,
}: {
  purchase: PurchaseWithStore;
  showBalance?: boolean;
}) {
  const Icon = showBalance ? ReceiptText : ShoppingBag;
  const status = statusLabels[purchase.status];
  return (
    <li>
      <Link className="home-trip" href={`/purchases/${purchase.id}`}>
        <span className="home-trip-icon" aria-hidden>
          <Icon size={18} strokeWidth={1.6} />
        </span>
        <div className="home-trip-detail">
          <p className="home-trip-title">{purchase.storeName ?? purchaseLabel(purchase)}</p>
          <p className="home-trip-meta home-trip-items">
            {formatShortDate(purchase.date)} · {itemCountLabel(purchase.items.length)}
            {showBalance ? ` · ${itemsPreview(purchase.items)}` : null}
          </p>
          {showBalance ? (
            <p className="home-trip-meta home-trip-totals">
              <span>Total <Money amount={purchase.totalAmount} splitDecimals={false} /></span>
              <span>Paid <Money amount={purchase.amountPaid} splitDecimals={false} /></span>
            </p>
          ) : (
            <p className="home-trip-meta home-trip-items">{itemsPreview(purchase.items)}</p>
          )}
        </div>
        <div className="home-trip-amount">
          <Money
            amount={showBalance ? purchase.balanceRemaining : purchase.totalAmount}
            splitDecimals={false}
          />
          <p data-status={purchase.status}>
            {showBalance ? `Left to pay · ${status}` : status}
          </p>
          {!showBalance && purchase.balanceRemaining > 0 ? (
            <p>Left <Money amount={purchase.balanceRemaining} splitDecimals={false} /></p>
          ) : null}
        </div>
        <ChevronRight className="home-trip-chevron" size={15} strokeWidth={1.5} aria-hidden />
      </Link>
    </li>
  );
}
