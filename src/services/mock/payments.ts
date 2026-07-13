import type {
  CreatePaymentInput,
  ListFilters,
  Payment,
  PaymentWithDetails,
  UpdatePaymentInput,
} from "@/types";
import { matchesDateRange } from "@/utils/dateRange";
import { roundMoney, settlePurchase } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import { delay } from "./delay";
import { mockStore, recomputeStoreTotals } from "./store";

/** Recompute purchase settlement from the sum of its payments. */
function syncPurchasePaidFromPayments(purchaseId: string): void {
  const purchases = mockStore.getPurchases();
  const purchase = purchases.find((p) => p.id === purchaseId);
  if (!purchase) return;

  const totalPaid = roundMoney(
    mockStore
      .getPayments()
      .filter((p) => p.purchaseId === purchaseId)
      .reduce((sum, p) => sum + p.amount, 0),
  );

  const updated = settlePurchase({
    ...purchase,
    amountPaid: Math.min(totalPaid, purchase.totalAmount),
  });
  mockStore.setPurchases(
    purchases.map((p) => (p.id === purchaseId ? updated : p)),
  );
  recomputeStoreTotals();
}

function withDetails(payment: Payment): PaymentWithDetails {
  const purchase = mockStore
    .getPurchases()
    .find((p) => p.id === payment.purchaseId);
  const store = purchase?.storeId
    ? mockStore.getStores().find((s) => s.id === purchase.storeId)
    : undefined;
  return {
    ...payment,
    purchaseLabel: purchase ? purchaseLabel(purchase) : "Unknown purchase",
    storeName: store?.name,
  };
}

export async function getPayments(
  filters: ListFilters = {},
): Promise<ServiceResult<PaymentWithDetails[]>> {
  await delay();
  try {
    let list = mockStore.getPayments().map(withDetails);

    if (filters.storeId) {
      const purchaseIds = new Set(
        mockStore
          .getPurchases()
          .filter((p) => p.storeId === filters.storeId)
          .map((p) => p.id),
      );
      list = list.filter((p) => purchaseIds.has(p.purchaseId));
    }
    if (filters.range && filters.range !== "all") {
      list = list.filter((p) => matchesDateRange(p.date, filters.range));
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.purchaseLabel.toLowerCase().includes(q) ||
          p.storeName?.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => b.date.localeCompare(a.date));
    return ok(list);
  } catch {
    return err("Failed to load payments.");
  }
}

export async function createPayment(
  input: CreatePaymentInput,
): Promise<ServiceResult<Payment>> {
  await delay();
  try {
    const purchases = mockStore.getPurchases();
    const purchase = purchases.find((p) => p.id === input.purchaseId);
    if (!purchase) return err("Purchase not found.");

    const amount = roundMoney(input.amount);
    if (!(amount > 0)) return err("Payment amount must be greater than zero.");
    if (amount > purchase.balanceRemaining) {
      return err("Payment exceeds remaining balance.");
    }

    const payment: Payment = {
      id: `pay_${crypto.randomUUID().slice(0, 8)}`,
      purchaseId: purchase.id,
      amount,
      date: input.date,
      note: input.note?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    mockStore.setPayments([payment, ...mockStore.getPayments()]);

    const updated = settlePurchase({
      ...purchase,
      amountPaid: roundMoney(purchase.amountPaid + amount),
    });
    mockStore.setPurchases(
      purchases.map((p) => (p.id === updated.id ? updated : p)),
    );
    recomputeStoreTotals();

    return ok(payment);
  } catch {
    return err("Failed to record payment.");
  }
}

export async function updatePayment(
  id: string,
  input: UpdatePaymentInput,
): Promise<ServiceResult<Payment>> {
  await delay();
  try {
    const payments = mockStore.getPayments();
    const existing = payments.find((p) => p.id === id);
    if (!existing) return err("Payment not found.");

    const purchase = mockStore
      .getPurchases()
      .find((p) => p.id === existing.purchaseId);
    if (!purchase) return err("Purchase not found.");

    const nextAmount =
      input.amount !== undefined
        ? roundMoney(input.amount)
        : existing.amount;

    if (!(nextAmount > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    // Other payments + this one must not exceed purchase total
    const others = payments
      .filter((p) => p.purchaseId === existing.purchaseId && p.id !== id)
      .reduce((sum, p) => sum + p.amount, 0);
    if (roundMoney(others + nextAmount) > purchase.totalAmount) {
      return err("Payments cannot exceed the purchase total.");
    }

    const updated: Payment = {
      ...existing,
      amount: nextAmount,
      date: input.date ?? existing.date,
      note:
        input.note === null
          ? undefined
          : input.note !== undefined
            ? input.note.trim() || undefined
            : existing.note,
    };

    mockStore.setPayments(payments.map((p) => (p.id === id ? updated : p)));
    syncPurchasePaidFromPayments(existing.purchaseId);
    return ok(updated);
  } catch {
    return err("Failed to update payment.");
  }
}

export async function deletePayment(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  await delay();
  try {
    const payments = mockStore.getPayments();
    const existing = payments.find((p) => p.id === id);
    if (!existing) return err("Payment not found.");

    mockStore.setPayments(payments.filter((p) => p.id !== id));
    syncPurchasePaidFromPayments(existing.purchaseId);
    return ok({ id });
  } catch {
    return err("Failed to delete payment.");
  }
}
