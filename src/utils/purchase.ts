import type { Purchase, PurchaseItem } from "@/types";
import { formatCurrency } from "@/utils/format";

/** Short title for lists (first item + count). */
export function purchaseLabel(purchase: Pick<Purchase, "items">): string {
  const items = purchase.items;
  if (items.length === 0) return "Empty purchase";
  if (items.length === 1) return items[0]!.name;
  return `${items[0]!.name} +${items.length - 1} more`;
}

export function itemCountLabel(count: number): string {
  return count === 1 ? "1 item" : `${count} items`;
}

/** Comma-separated preview of item names (truncated). */
export function itemsPreview(
  items: PurchaseItem[],
  maxNames = 3,
): string {
  if (items.length === 0) return "No items";
  const names = items.slice(0, maxNames).map((i) => i.name);
  const extra = items.length - names.length;
  if (extra > 0) return `${names.join(", ")} +${extra}`;
  return names.join(", ");
}

/** "2" not "2.000" — trims trailing zeros from decimal quantities. */
export function formatQty(quantity: number): string {
  return String(Number(quantity.toFixed(3)));
}

/** Receipt grammar for a line: "2 × ₹45.00" or "₹45.00 each". */
export function qtyUnitLabel(quantity: number, unitPrice: number): string {
  return quantity !== 1
    ? `${formatQty(quantity)} × ${formatCurrency(unitPrice)}`
    : `${formatCurrency(unitPrice)} each`;
}
