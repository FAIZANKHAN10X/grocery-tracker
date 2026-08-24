/**
 * DB (snake_case) ↔ domain (camelCase) mapping.
 * Components never import these types.
 */
import type {
  Payment,
  PaymentStatus,
  Purchase,
  PurchaseItem,
  PurchaseWithStore,
  Store,
} from "@/types";
import { deriveStatus, roundMoney } from "@/utils/money";

export type DbStore = {
  id: string;
  name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type DbPurchaseItem = {
  id: string;
  purchase_id: string;
  name: string;
  /** Optional: lite selects (list/analytics) fetch names only. */
  quantity?: number | string;
  unit_price?: number | string | null;
  total_price?: number | string | null;
  created_at?: string;
  updated_at?: string;
};

export type DbPurchase = {
  id: string;
  store_id: string | null;
  purchase_date: string;
  total_amount: number | string;
  amount_paid: number | string;
  balance_remaining: number | string;
  receipt_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  purchase_items?: DbPurchaseItem[] | null;
  stores?: { id: string; name: string } | null;
};

export type DbPayment = {
  id: string;
  purchase_id: string;
  amount: number | string;
  payment_date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
};

function num(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return roundMoney(typeof value === "string" ? Number(value) : value);
}

export function mapItem(row: DbPurchaseItem): PurchaseItem {
  return {
    id: row.id,
    name: row.name,
    quantity: (row.quantity !== undefined && row.quantity !== null
      ? num(row.quantity)
      : 1) || 1,
    unitPrice: row.unit_price === undefined ? 0 : num(row.unit_price),
    price: row.total_price === undefined ? 0 : num(row.total_price),
  };
}

export function mapPurchase(
  row: DbPurchase,
  items?: PurchaseItem[],
): Purchase {
  const totalAmount = num(row.total_amount);
  const amountPaid = num(row.amount_paid);
  const balanceRemaining = num(row.balance_remaining);
  const status: PaymentStatus = deriveStatus(totalAmount, amountPaid);
  const mappedItems =
    items ??
    (row.purchase_items ?? []).map(mapItem).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

  return {
    id: row.id,
    storeId: row.store_id ?? undefined,
    date: row.purchase_date,
    items: mappedItems,
    totalAmount,
    amountPaid,
    balanceRemaining,
    status,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

export function mapPurchaseWithStore(row: DbPurchase): PurchaseWithStore {
  const purchase = mapPurchase(row);
  return {
    ...purchase,
    storeName: row.stores?.name,
  };
}

export function mapPayment(row: DbPayment): Payment {
  return {
    id: row.id,
    purchaseId: row.purchase_id,
    amount: num(row.amount),
    date: row.payment_date,
    note: row.note ?? undefined,
    createdAt: row.created_at,
  };
}

export function mapStore(
  row: DbStore,
  totals?: {
    totalSpent: number;
    totalPaid: number;
    totalCredit: number;
    purchaseCount: number;
  },
): Store {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    totalSpent: totals?.totalSpent ?? 0,
    totalPaid: totals?.totalPaid ?? 0,
    totalCredit: totals?.totalCredit ?? 0,
    purchaseCount: totals?.purchaseCount ?? 0,
  };
}

export function settlementFields(totalAmount: number, amountPaid: number) {
  const total = roundMoney(totalAmount);
  const paid = roundMoney(Math.min(Math.max(0, amountPaid), total));
  const balanceRemaining = roundMoney(Math.max(0, total - paid));
  return {
    total_amount: total,
    amount_paid: paid,
    balance_remaining: balanceRemaining,
  };
}
