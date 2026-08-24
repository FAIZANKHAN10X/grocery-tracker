import type {
  DashboardData,
  DateRangePreset,
  LedgerSummary,
  ListFilters,
  PurchaseWithStore,
  ReportData,
  StoreSpendRow,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { matchesDateRange } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { err, ok, type ServiceResult } from "../result";
import { mapPurchaseWithStore, type DbPurchase } from "./mappers";

const PURCHASE_SELECT = `
  *,
  purchase_items ( id, name ),
  stores ( id, name )
`;

async function fetchAllPurchases(): Promise<ServiceResult<PurchaseWithStore[]>> {
  const { data, error } = await supabase
    .from("purchases")
    .select(PURCHASE_SELECT)
    .order("purchase_date", { ascending: false });

  if (error) return err(error.message);
  return ok((data as DbPurchase[]).map(mapPurchaseWithStore));
}

async function storeCount(): Promise<number> {
  const { count, error } = await supabase
    .from("stores")
    .select("id", { count: "exact", head: true });
  if (error) return 0;
  return count ?? 0;
}

function buildSummary(
  all: PurchaseWithStore[],
  range: DateRangePreset,
  storesCount: number,
): LedgerSummary {
  const inRange = all.filter((p) => matchesDateRange(p.date, range));
  const openTotal = roundMoney(
    all.reduce((s, p) => s + p.balanceRemaining, 0),
  );

  return {
    totalSpent: roundMoney(inRange.reduce((s, p) => s + p.totalAmount, 0)),
    totalPaid: roundMoney(inRange.reduce((s, p) => s + p.amountPaid, 0)),
    totalCredit: openTotal,
    openBalances: openTotal,
    purchaseCount: inRange.length,
    storeCount: storesCount,
    paidCount: inRange.filter((p) => p.status === "paid").length,
    partialCount: inRange.filter((p) => p.status === "partial").length,
    creditCount: inRange.filter((p) => p.status === "credit").length,
  };
}

function openPurchasesSorted(
  all: PurchaseWithStore[],
  limit?: number,
): PurchaseWithStore[] {
  const list = all
    .filter((p) => p.balanceRemaining > 0)
    .sort((a, b) => b.balanceRemaining - a.balanceRemaining);
  return limit ? list.slice(0, limit) : list;
}

function topStoresBySpend(
  all: PurchaseWithStore[],
  range: DateRangePreset,
  limit = 5,
): StoreSpendRow[] {
  const inRange = all.filter((p) => matchesDateRange(p.date, range));
  const byStore = new Map<
    string,
    { name: string; spent: number; credit: number; count: number }
  >();

  for (const p of inRange) {
    if (!p.storeId) continue;
    const name = p.storeName ?? "Unknown";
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
  try {
    const allResult = await fetchAllPurchases();
    if (!allResult.ok) return allResult;
    const range: DateRangePreset = filters.range ?? "all";
    const nStores = await storeCount();
    return ok(buildSummary(allResult.data, range, nStores));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load summary.");
  }
}

export async function getDashboardData(
  filters: Pick<ListFilters, "range"> = {},
  recentLimit = 5,
): Promise<ServiceResult<DashboardData>> {
  try {
    const allResult = await fetchAllPurchases();
    if (!allResult.ok) return allResult;
    const all = allResult.data;
    const range: DateRangePreset = filters.range ?? "all";
    const nStores = await storeCount();
    const open = openPurchasesSorted(all);
    const openTotal = roundMoney(
      open.reduce((s, p) => s + p.balanceRemaining, 0),
    );

    const recent = all
      .filter((p) => matchesDateRange(p.date, range))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, recentLimit);

    return ok({
      summary: buildSummary(all, range, nStores),
      openTotal,
      openCount: open.length,
      needsAttention: open.slice(0, 3),
      recentPurchases: recent,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load dashboard.");
  }
}

export async function getReportData(
  filters: Pick<ListFilters, "range"> = {},
): Promise<ServiceResult<ReportData>> {
  try {
    const allResult = await fetchAllPurchases();
    if (!allResult.ok) return allResult;
    const all = allResult.data;
    const range: DateRangePreset = filters.range ?? "all";
    const nStores = await storeCount();

    return ok({
      summary: buildSummary(all, range, nStores),
      topStores: topStoresBySpend(all, range),
      openPurchases: openPurchasesSorted(all, 5),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load report.");
  }
}

export type SettlePurchasesResult = {
  cleared: number;
  skipped: number;
  total: number;
};

/**
 * Bulk-clear open balances: one full-balance payment per selected trip,
 * settled atomically in a single transaction. Trips that are already paid
 * (or no longer visible) are skipped and reported, never fail the batch.
 */
export async function settlePurchases(
  purchaseIds: string[],
  date: string,
): Promise<ServiceResult<SettlePurchasesResult>> {
  try {
    if (!purchaseIds.length) {
      return err("Select at least one trip to clear.");
    }

    const { data, error } = await supabase.rpc("settle_purchases", {
      p_purchase_ids: purchaseIds,
      p_payment_date: date,
    });

    if (error) return err(error.message);

    const row = data as {
      cleared?: number;
      skipped?: number;
      total?: number | string;
    };
    return ok({
      cleared: row.cleared ?? 0,
      skipped: row.skipped ?? 0,
      total: roundMoney(Number(row.total) || 0),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to clear trips.");
  }
}
