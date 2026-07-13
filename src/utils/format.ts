import { format, parseISO } from "date-fns";
import type { PaymentStatus } from "@/types";

/** Centralized INR formatter — all money UI must use this. */
const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Display-only helpers. Domain math lives in `utils/money`. */

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatDate(iso: string, pattern = "d MMM yyyy"): string {
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  return formatDate(iso, "d MMM");
}

export function statusLabel(status: PaymentStatus): string {
  switch (status) {
    case "paid":
      return "Paid";
    case "partial":
      return "Partial";
    case "credit":
      return "Credit";
  }
}
