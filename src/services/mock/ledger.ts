import type {
  DashboardData,
  DateRangePreset,
  LedgerSummary,
  ListFilters,
  Purchase,
  PurchaseWithStore,
  ReportData,
  StoreSpendRow,
} from "@/types";
import { matchesDateRange } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { err, ok, type ServiceResult } from "../result";
import { delay } from "./delay";
import { mockStore, recomputeStoreTotals } from "./store";

function enrich(p: Purchase): PurchaseWithStore {
  const stores = mockStore.getStores();
  return {
    ...p,
    items: p.items.map((i) => ({ ...i })),
    storeName: p.storeId
      ? stores.find((s) => s.id === p.storeId)?.name
      : undefined,
  };
}

function buildSummary(range: DateRangePreset): LedgerSummary {
  recomputeStoreTotals();
  const purchases = mockStore
    .getPurchases()
    .filter((p) => matchesDateRange(p.date, range));
  const stores = mockStore.getStores();

  // Live open credit is always all-time; period only filters activity metrics
  const allOpen = mockStore
    .getPurchases()
    .reduce((s, p) => s + p.balanceRemaining, 0);

  const totalSpent = roundMoney(
    purchases.reduce((s, p) => s + p.totalAmount, 0),
  );
  const totalPaid = roundMoney(
    purchases.reduce((s, p) => s + p.amountPaid, 0),
  );
  const totalCredit = roundMoney(allOpen);

  return {
    totalSpent,
    totalPaid,
    totalCredit,
    openBalances: totalCredit,
    purchaseCount: purchases.length,
    storeCount: stores.length,
    paidCount: purchases.filter((p) => p.status === "paid").length,
    partialCount: purchases.filter((p) => p.status === "partial").length,
    creditCount: purchases.filter((p) => p.status === "credit").length,
  };
}

function openPurchasesSorted(limit?: number): PurchaseWithStore[] {
  const list = mockStore
    .getPurchases()
    .filter((p) => p.balanceRemaining > 0)
    .map(enrich)
    .sort((a, b) => b.balanceRemaining - a.balanceRemaining);
  return limit ? list.slice(0, limit) : list;
}

function recentPurchases(
  range: DateRangePreset,
  limit: number,
): PurchaseWithStore[] {
  return mockStore
    .getPurchases()
    .filter((p) => matchesDateRange(p.date, range))
    .map(enrich)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

function topStoresBySpend(range: DateRangePreset, limit = 5): StoreSpendRow[] {
  recomputeStoreTotals();
  const inRange = mockStore
    .getPurchases()
    .filter((p) => matchesDateRange(p.date, range));

  const byStore = new Map<
    string,
    { name: string; spent: number; credit: number; count: number }
  >();

  for (const p of inRange) {
    if (!p.storeId) continue;
    const store = mockStore.getStores().find((s) => s.id === p.storeId);
    const name = store?.name ?? "Unknown";
    const cur = byStore.get(p.storeId) ?? {
      name,
      spent: 0,
      credit: 0,
      count: 0,
    };
    cur.spent += p.totalAmount;
    cur.credit += p.balanceRemaining;
    cur.count += 1;
    byStore.set(p.storeId, cur);
  }

  return [...byStore.entries()]
    .map(([storeId, v]) => ({
      storeId,
      storeName: v.name,
      totalSpent: roundMoney(v.spent),
      totalCredit: roundMoney(v.credit),
      purchaseCount: v.count,
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, limit);
}

export async function getLedgerSummary(
  filters: Pick<ListFilters, "range"> = {},
): Promise<ServiceResult<LedgerSummary>> {
  await delay();
  try {
    const range: DateRangePreset = filters.range ?? "all";
    return ok(buildSummary(range));
  } catch {
    return err("Failed to load summary.");
  }
}

export async function getDashboardData(
  filters: Pick<ListFilters, "range"> = {},
  recentLimit = 5,
): Promise<ServiceResult<DashboardData>> {
  await delay();
  try {
    const range: DateRangePreset = filters.range ?? "all";
    const open = openPurchasesSorted();
    const openTotal = roundMoney(
      open.reduce((s, p) => s + p.balanceRemaining, 0),
    );
    return ok({
      summary: buildSummary(range),
      openTotal,
      openCount: open.length,
      needsAttention: open.slice(0, 3),
      recentPurchases: recentPurchases(range, recentLimit),
    });
  } catch {
    return err("Failed to load dashboard.");
  }
}

export async function getReportData(
  filters: Pick<ListFilters, "range"> = {},
): Promise<ServiceResult<ReportData>> {
  await delay();
  try {
    const range: DateRangePreset = filters.range ?? "all";
    return ok({
      summary: buildSummary(range),
      topStores: topStoresBySpend(range),
      openPurchases: openPurchasesSorted(5),
    });
  } catch {
    return err("Failed to load report.");
  }
}

export type SettlePurchasesResult = {
  cleared: number;
  skipped: number;
  total: number;
};

/**
 * Bulk-clear open balances (mock parity with the settle_purchases RPC):
 * one full-balance payment per selected trip; already-settled trips are
 * skipped and reported.
 */
export async function settlePurchases(
  purchaseIds: string[],
  date: string,
): Promise<ServiceResult<SettlePurchasesResult>> {
  await delay();
  try {
    if (!purchaseIds.length) {
      return err("Select at least one trip to clear.");
    }

    const purchases = mockStore.getPurchases();
    let cleared = 0;
    let skipped = 0;
    let total = 0;

    for (const id of purchaseIds) {
      const purchase = purchases.find((p) => p.id === id);
      if (!purchase || roundMoney(purchase.balanceRemaining) <= 0) {
        skipped += 1;
        continue;
      }
      mockStore.setPayments([
        {
          id: `pay_${crypto.randomUUID().slice(0, 8)}`,
          purchaseId: id,
          amount: purchase.balanceRemaining,
          date,
          note: "Bulk clear",
          createdAt: new Date().toISOString(),
        },
        ...mockStore.getPayments(),
      ]);
      total += purchase.balanceRemaining;
      cleared += 1;
    }

    // Settlement sync mirrors the RPC's per-trip resync (sum of payments).
    const payments = mockStore.getPayments();
    mockStore.setPurchases(
      purchases.map((p) => {
        if (!purchaseIds.includes(p.id)) return p;
        const paidSum = payments
          .filter((pay) => pay.purchaseId === p.id)
          .reduce((s, pay) => s + pay.amount, 0);
        return {
          ...p,
          amountPaid: Math.min(roundMoney(paidSum), p.totalAmount),
          balanceRemaining: Math.max(
            roundMoney(p.totalAmount - paidSum),
            0,
          ),
        };
      }),
    );
    recomputeStoreTotals();

    return ok({
      cleared,
      skipped,
      total: roundMoney(total),
    });
  } catch {
    return err("Failed to clear trips.");
  }
}
