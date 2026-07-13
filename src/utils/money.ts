import type { PaymentStatus, Purchase, PurchaseItem } from "@/types";

/** Round to paise (2 decimal places) — shared by services and settlement. */
export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** Normalize a line item (qty, unit price, line total). */
export function normalizePurchaseItem(
  item: Omit<PurchaseItem, "id"> & { id?: string },
  id: string,
): PurchaseItem {
  const quantity =
    item.quantity && item.quantity > 0 ? item.quantity : 1;
  const unitPrice = roundMoney(
    item.unitPrice > 0
      ? item.unitPrice
      : item.price > 0
        ? item.price / quantity
        : 0,
  );
  const price = roundMoney(
    item.price > 0 ? item.price : quantity * unitPrice,
  );
  return {
    id,
    name: item.name.trim(),
    quantity,
    unitPrice,
    price,
  };
}

/** Sum line items into a receipt total. */
export function sumItemPrices(items: Pick<PurchaseItem, "price">[]): number {
  return roundMoney(items.reduce((sum, item) => sum + item.price, 0));
}

/** Derive settlement status from amounts (single source of truth). */
export function deriveStatus(
  totalAmount: number,
  amountPaid: number,
): PaymentStatus {
  if (amountPaid <= 0) return "credit";
  if (amountPaid >= totalAmount) return "paid";
  return "partial";
}

/**
 * Normalize paid/balance/status on a purchase session.
 * Always recomputes totalAmount from items when items are present.
 */
export function settlePurchase(purchase: Purchase): Purchase {
  const items = purchase.items.map((item) =>
    normalizePurchaseItem(item, item.id),
  );
  const totalAmount = sumItemPrices(items);
  const amountPaid = roundMoney(purchase.amountPaid);
  const balanceRemaining = roundMoney(Math.max(0, totalAmount - amountPaid));
  return {
    ...purchase,
    items,
    totalAmount,
    amountPaid,
    balanceRemaining,
    status: deriveStatus(totalAmount, amountPaid),
  };
}
