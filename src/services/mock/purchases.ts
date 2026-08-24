import type {
  CreatePurchaseInput,
  ListFilters,
  Purchase,
  PurchaseDetail,
  PurchaseItem,
  PurchaseWithStore,
  Store,
  UpdatePurchaseInput,
} from "@/types";
import { matchesDateRange } from "@/utils/dateRange";
import {
  normalizePurchaseItem,
  roundMoney,
  settlePurchase,
  sumItemPrices,
} from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import { delay } from "./delay";
import { mockStore, recomputeStoreTotals } from "./store";

function withStoreName(purchase: Purchase): PurchaseWithStore {
  if (!purchase.storeId) {
    return { ...purchase, items: purchase.items.map((i) => ({ ...i })) };
  }
  const store = mockStore
    .getStores()
    .find((s) => s.id === purchase.storeId);
  return {
    ...purchase,
    items: purchase.items.map((i) => ({ ...i })),
    storeName: store?.name,
  };
}

function ensureStoreId(input: CreatePurchaseInput): ServiceResult<string | undefined> {
  if (input.storeId) {
    const store = mockStore.getStores().find((s) => s.id === input.storeId);
    if (!store) return err("Store not found.");
    return ok(store.id);
  }

  const newName = input.newStoreName?.trim();
  if (!newName) return ok(undefined);

  const existing = mockStore
    .getStores()
    .find((s) => s.name.toLowerCase() === newName.toLowerCase());
  if (existing) return ok(existing.id);

  const store: Store = {
    id: `store_${crypto.randomUUID().slice(0, 8)}`,
    name: newName,
    createdAt: new Date().toISOString(),
    totalSpent: 0,
    totalPaid: 0,
    totalCredit: 0,
    purchaseCount: 0,
  };
  mockStore.setStores([store, ...mockStore.getStores()]);
  return ok(store.id);
}

function resolveAmountPaid(
  mode: CreatePurchaseInput["paymentMode"],
  total: number,
  partialAmount: number | undefined,
): ServiceResult<number> {
  if (mode === "paid") return ok(total);
  if (mode === "credit") return ok(0);
  const paid = roundMoney(partialAmount ?? 0);
  if (!(paid > 0)) {
    return err("Enter how much you already paid for a partial payment.");
  }
  if (paid >= total) {
    return err("Partial amount must be less than the total. Use Paid instead.");
  }
  return ok(paid);
}

export async function getPurchases(
  filters: ListFilters = {},
): Promise<ServiceResult<PurchaseWithStore[]>> {
  await delay();
  try {
    let list = mockStore.getPurchases().map(withStoreName);

    if (filters.storeId) {
      list = list.filter((p) => p.storeId === filters.storeId);
    }
    if (filters.status && filters.status !== "all") {
      list = list.filter((p) => p.status === filters.status);
    }
    if (filters.range && filters.range !== "all") {
      list = list.filter((p) => matchesDateRange(p.date, filters.range));
    }
    if (filters.openOnly) {
      list = list.filter((p) => p.balanceRemaining > 0);
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          purchaseLabel(p).toLowerCase().includes(q) ||
          p.items.some((i) => i.name.toLowerCase().includes(q)) ||
          p.storeName?.toLowerCase().includes(q) ||
          p.notes?.toLowerCase().includes(q),
      );
    }

    // Credit ledger sorts by urgency (largest balance first), not by date.
    if (filters.openOnly) {
      list.sort((a, b) => b.balanceRemaining - a.balanceRemaining);
    } else {
      list.sort((a, b) => b.date.localeCompare(a.date));
    }
    return ok(list);
  } catch {
    return err("Failed to load purchases.");
  }
}

export async function getPurchaseById(
  id: string,
): Promise<ServiceResult<PurchaseWithStore | null>> {
  await delay();
  try {
    const purchase = mockStore.getPurchases().find((p) => p.id === id);
    return ok(purchase ? withStoreName(purchase) : null);
  } catch {
    return err("Failed to load purchase.");
  }
}

export async function getPurchaseDetail(
  id: string,
): Promise<ServiceResult<PurchaseDetail | null>> {
  await delay();
  try {
    const found = mockStore.getPurchases().find((p) => p.id === id);
    if (!found) return ok(null);

    const payments = mockStore
      .getPayments()
      .filter((p) => p.purchaseId === id)
      .map((p) => ({ ...p }))
      .sort((a, b) => {
        const byDate = a.date.localeCompare(b.date);
        if (byDate !== 0) return byDate;
        return a.createdAt.localeCompare(b.createdAt);
      });

    return ok({
      purchase: withStoreName(found),
      payments,
    });
  } catch {
    return err("Failed to load purchase detail.");
  }
}

export async function createPurchase(
  input: CreatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  await delay();
  try {
    if (!input.items?.length) {
      return err("Add at least one grocery item.");
    }

    const normalizedItems: PurchaseItem[] = [];
    for (const raw of input.items) {
      const name = raw.name.trim();
      if (!name) return err("Each item needs a name.");
      const price = roundMoney(raw.price);
      if (!(price > 0)) return err(`“${name}” needs a price greater than zero.`);
      const quantity = raw.quantity && raw.quantity > 0 ? raw.quantity : 1;
      const unitPrice = roundMoney(
        raw.unitPrice && raw.unitPrice > 0 ? raw.unitPrice : price / quantity,
      );
      normalizedItems.push(
        normalizePurchaseItem(
          { name, quantity, unitPrice, price },
          `pi_${crypto.randomUUID().slice(0, 8)}`,
        ),
      );
    }

    const totalAmount = sumItemPrices(normalizedItems);
    if (!(totalAmount > 0)) return err("Purchase total must be greater than zero.");

    const storeResult = ensureStoreId(input);
    if (!storeResult.ok) return storeResult;

    const paidResult = resolveAmountPaid(
      input.paymentMode,
      totalAmount,
      input.amountPaid,
    );
    if (!paidResult.ok) return paidResult;

    const purchaseId = `pur_${crypto.randomUUID().slice(0, 8)}`;
    const draft: Purchase = {
      id: purchaseId,
      storeId: storeResult.data,
      date: input.date,
      items: normalizedItems,
      totalAmount,
      status: "credit",
      amountPaid: paidResult.data,
      balanceRemaining: 0,
      notes: input.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const purchase = settlePurchase(draft);
    mockStore.setPurchases([purchase, ...mockStore.getPurchases()]);

    // Initial payment for paid / partial (not credit)
    if (purchase.amountPaid > 0) {
      mockStore.setPayments([
        {
          id: `pay_${crypto.randomUUID().slice(0, 8)}`,
          purchaseId: purchase.id,
          amount: purchase.amountPaid,
          date: input.date,
          note: "Initial payment",
          createdAt: new Date().toISOString(),
        },
        ...mockStore.getPayments(),
      ]);
    }

    recomputeStoreTotals();
    return ok(purchase);
  } catch {
    return err("Failed to create purchase.");
  }
}

function parseItems(
  rawItems: NonNullable<UpdatePurchaseInput["items"]>,
): ServiceResult<PurchaseItem[]> {
  if (!rawItems.length) return err("Add at least one grocery item.");
  const normalizedItems: PurchaseItem[] = [];
  for (const raw of rawItems) {
    const name = raw.name.trim();
    if (!name) return err("Each item needs a name.");
    const price = roundMoney(raw.price);
    if (!(price > 0)) return err(`“${name}” needs a price greater than zero.`);
    const quantity = raw.quantity && raw.quantity > 0 ? raw.quantity : 1;
    const unitPrice = roundMoney(
      raw.unitPrice && raw.unitPrice > 0 ? raw.unitPrice : price / quantity,
    );
    normalizedItems.push(
      normalizePurchaseItem(
        { name, quantity, unitPrice, price },
        `pi_${crypto.randomUUID().slice(0, 8)}`,
      ),
    );
  }
  return ok(normalizedItems);
}

/**
 * Update purchase meta and/or items.
 * If items change, total recalculates atomically; edits that would pull the
 * total below what has already been paid are rejected (mirrors the live RPC).
 */
export async function updatePurchase(
  id: string,
  input: UpdatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  await delay();
  try {
    const purchases = mockStore.getPurchases();
    const existing = purchases.find((p) => p.id === id);
    if (!existing) return err("Purchase not found.");

    let items = existing.items.map((i) => ({ ...i }));
    if (input.items) {
      const parsed = parseItems(input.items);
      if (!parsed.ok) return parsed;
      items = parsed.data;

      const newTotal = sumItemPrices(items);
      const paidSum = mockStore
        .getPayments()
        .filter((p) => p.purchaseId === id)
        .reduce((sum, p) => sum + p.amount, 0);
      if (roundMoney(newTotal) < roundMoney(paidSum)) {
        return err(
          "New total would fall below what you have already paid.",
        );
      }
    }

    let storeId = existing.storeId;
    if (input.storeId === null) {
      storeId = undefined;
    } else if (input.storeId !== undefined) {
      const store = mockStore.getStores().find((s) => s.id === input.storeId);
      if (!store) return err("Store not found.");
      storeId = store.id;
    }

    const purchase = settlePurchase({
      ...existing,
      storeId,
      date: input.date ?? existing.date,
      notes:
        input.notes === null
          ? undefined
          : input.notes !== undefined
            ? input.notes.trim() || undefined
            : existing.notes,
      items,
      amountPaid: existing.amountPaid,
    });

    mockStore.setPurchases(
      purchases.map((p) => (p.id === id ? purchase : p)),
    );
    recomputeStoreTotals();
    return ok(purchase);
  } catch {
    return err("Failed to update purchase.");
  }
}

/** Delete purchase and all of its payments. */
export async function deletePurchase(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  await delay();
  try {
    const purchases = mockStore.getPurchases();
    if (!purchases.some((p) => p.id === id)) {
      return err("Purchase not found.");
    }
    mockStore.setPurchases(purchases.filter((p) => p.id !== id));
    mockStore.setPayments(
      mockStore.getPayments().filter((p) => p.purchaseId !== id),
    );
    recomputeStoreTotals();
    return ok({ id });
  } catch {
    return err("Failed to delete purchase.");
  }
}
