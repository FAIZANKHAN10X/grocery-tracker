/**
 * In-memory store backed by seed data.
 * Private to the mock package — never imported from UI.
 */
import { seedPayments, seedPurchases, seedStores } from "@/data/seed";
import type { Payment, Purchase, Store } from "@/types";
import { roundMoney } from "@/utils/money";

function cloneStores(): Store[] {
  return seedStores.map((s) => ({ ...s }));
}

function clonePurchases(): Purchase[] {
  return seedPurchases.map((p) => ({
    ...p,
    items: p.items.map((i) => ({ ...i })),
  }));
}

function clonePayments(): Payment[] {
  return seedPayments.map((p) => ({ ...p }));
}

let stores = cloneStores();
let purchases = clonePurchases();
let payments = clonePayments();

/** Recompute denormalized store totals from purchases. */
export function recomputeStoreTotals(): void {
  stores = stores.map((store) => {
    const storePurchases = purchases.filter((p) => p.storeId === store.id);
    const totalSpent = storePurchases.reduce(
      (sum, p) => sum + p.totalAmount,
      0,
    );
    const totalPaid = storePurchases.reduce(
      (sum, p) => sum + p.amountPaid,
      0,
    );
    const totalCredit = storePurchases.reduce(
      (sum, p) => sum + p.balanceRemaining,
      0,
    );
    return {
      ...store,
      totalSpent: roundMoney(totalSpent),
      totalPaid: roundMoney(totalPaid),
      totalCredit: roundMoney(totalCredit),
      purchaseCount: storePurchases.length,
    };
  });
}

recomputeStoreTotals();

export const mockStore = {
  getStores: () => stores,
  getPurchases: () => purchases,
  getPayments: () => payments,
  setStores: (next: Store[]) => {
    stores = next;
  },
  setPurchases: (next: Purchase[]) => {
    purchases = next;
  },
  setPayments: (next: Payment[]) => {
    payments = next;
  },
  reset: () => {
    stores = cloneStores();
    purchases = clonePurchases();
    payments = clonePayments();
    recomputeStoreTotals();
  },
};
