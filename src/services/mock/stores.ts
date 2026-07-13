import type {
  CreateStoreInput,
  ListFilters,
  Store,
  StoreDetail,
} from "@/types";
import { matchesDateRange } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import { delay } from "./delay";
import { mockStore, recomputeStoreTotals } from "./store";

function applySearch(list: Store[], search?: string): Store[] {
  if (!search?.trim()) return list;
  const q = search.trim().toLowerCase();
  return list.filter(
    (s) =>
      s.name.toLowerCase().includes(q) || s.notes?.toLowerCase().includes(q),
  );
}

export async function getStores(
  filters: ListFilters = {},
): Promise<ServiceResult<Store[]>> {
  await delay();
  try {
    recomputeStoreTotals();
    let list = [...mockStore.getStores()];
    list = applySearch(list, filters.search);
    list.sort((a, b) => a.name.localeCompare(b.name));
    return ok(list);
  } catch {
    return err("Failed to load stores.");
  }
}

export async function getStoreById(
  id: string,
): Promise<ServiceResult<Store | null>> {
  await delay();
  try {
    recomputeStoreTotals();
    const store = mockStore.getStores().find((s) => s.id === id) ?? null;
    return ok(store);
  } catch {
    return err("Failed to load store.");
  }
}

export async function getStoreDetail(
  id: string,
  filters: ListFilters = {},
): Promise<ServiceResult<StoreDetail | null>> {
  await delay();
  try {
    recomputeStoreTotals();
    const store = mockStore.getStores().find((s) => s.id === id) ?? null;
    if (!store) return ok(null);

    let purchases = mockStore
      .getPurchases()
      .filter((p) => p.storeId === id);
    if (filters.range && filters.range !== "all") {
      purchases = purchases.filter((p) =>
        matchesDateRange(p.date, filters.range),
      );
    }
    purchases.sort((a, b) => b.date.localeCompare(a.date));

    const purchaseIds = new Set(purchases.map((p) => p.id));
    const payments = mockStore
      .getPayments()
      .filter((p) => purchaseIds.has(p.purchaseId))
      .map((p) => {
        const purchase = purchases.find((x) => x.id === p.purchaseId);
        return {
          ...p,
          purchaseLabel: purchase
            ? purchaseLabel(purchase)
            : "Unknown purchase",
          storeName: store.name,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalSpent = roundMoney(
      purchases.reduce((s, p) => s + p.totalAmount, 0),
    );
    const totalPaid = roundMoney(
      purchases.reduce((s, p) => s + p.amountPaid, 0),
    );
    const balanceDue = roundMoney(
      purchases.reduce((s, p) => s + p.balanceRemaining, 0),
    );

    return ok({
      store,
      purchases,
      payments,
      summary: { totalSpent, totalPaid, balanceDue },
    });
  } catch {
    return err("Failed to load store detail.");
  }
}

export async function createStore(
  input: CreateStoreInput,
): Promise<ServiceResult<Store>> {
  await delay();
  try {
    const name = input.name.trim();
    if (!name) return err("Store name is required.");

    const store: Store = {
      id: `store_${crypto.randomUUID().slice(0, 8)}`,
      name,
      notes: input.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
      totalSpent: 0,
      totalPaid: 0,
      totalCredit: 0,
      purchaseCount: 0,
    };

    mockStore.setStores([store, ...mockStore.getStores()]);
    return ok(store);
  } catch {
    return err("Failed to create store.");
  }
}
