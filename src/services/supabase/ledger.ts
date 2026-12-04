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
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { err, ok, type ServiceResult } from "../result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { timed } from "@/lib/perf";
import { mapPurchaseWithStore, type DbPurchase } from "./mappers";

const PURCHASE_SELECT = `
  *,
  purchase_items ( id, name ),
  stores ( id, name )
`;

async function storeCount(client?: SupabaseClient): Promise<number> {
  const db = client ?? supabase;
  const { count, error } = await timed("db.stores.count", () =>
    db.from("stores").select("id", { count: "exact", head: true }),
  );
  if (error) return 0;
  return count ?? 0;
}

/**
 * Narrow fetch: apply server-side purchase_date bounds so only the requested
 * window transfers. Used by summary/report/dashboard aggregations — avoids
 * fetching entire history when the user views "week" or "month".
 */
async function fetchPurchasesForRange(
  range: DateRangePreset,
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseWithStore[]>> {
  const db = client ?? supabase;
  let query = db.from("purchases").select(PURCHASE_SELECT);
  if (range !== "all") {
    const bounds = getDateRangeBounds(range);
    if (bounds) query = query.gte("purchase_date", bounds.start).lte("purchase_date", bounds.end);
  }
  query = query.order("purchase_date", { ascending: false });
  const { data, error } = await timed("db.ledger.range_purchases", () => query);
  if (error) return err(error.message);
  return ok((data as DbPurchase[]).map(mapPurchaseWithStore));
}

async function fetchOpenPurchases(
  limit?: number,
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseWithStore[]>> {
  const db = client ?? supabase;
  let query = db
    .from("purchases")
    .select(PURCHASE_SELECT)
    .gt("balance_remaining", 0)
    .order("balance_remaining", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await timed("db.ledger.open_purchases", () => query);
  if (error) return err(error.message);
  return ok((data as DbPurchase[]).map(mapPurchaseWithStore));
}

async function fetchOpenTotal(client?: SupabaseClient): Promise<number> {
  // Single-column aggregate fetch avoids pulling full purchase rows just for a sum.
  // For small open sets, the row set is small; for correctness we fetch amounts only.
  const db = client ?? supabase;
  const { data, error } = await timed("db.ledger.open_total", () =>
    db
      .from("purchases")
      .select("balance_remaining")
      .gt("balance_remaining", 0),
  );
  if (error) return 0;
  return roundMoney((data ?? []).reduce((s: number, r: { balance_remaining: number | string }) => s + (Number(r.balance_remaining) || 0), 0));
}

function buildSummary(
  inRange: PurchaseWithStore[],
  openTotal: number,
  storesCount: number,
): LedgerSummary {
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

function topStoresBySpend(
  inRange: PurchaseWithStore[],
  limit = 5,
): StoreSpendRow[] {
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
  client?: SupabaseClient,
): Promise<ServiceResult<LedgerSummary>> {
  try {
    const db = client ?? supabase;
    const range: DateRangePreset = filters.range ?? "all";
    const bounds = range !== "all" ? getDateRangeBounds(range) : null;
    const [rpcResult, openTotal, nStores] = await Promise.all([
      timed("db.ledger.summary_rpc", () =>
        db.rpc("get_ledger_summary", {
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
        }),
      ),
      fetchOpenTotal(db),
      storeCount(db),
    ]);
    if (!rpcResult.error && rpcResult.data) {
      const row = rpcResult.data as {
        totalSpent: number | string;
        totalPaid: number | string;
        purchaseCount: number | string;
        paidCount: number | string;
        partialCount: number | string;
        creditCount: number | string;
      };
      return ok({
        totalSpent: roundMoney(Number(row.totalSpent) || 0),
        totalPaid: roundMoney(Number(row.totalPaid) || 0),
        totalCredit: openTotal,
        openBalances: openTotal,
        purchaseCount: Number(row.purchaseCount) || 0,
        storeCount: nStores,
        paidCount: Number(row.paidCount) || 0,
        partialCount: Number(row.partialCount) || 0,
        creditCount: Number(row.creditCount) || 0,
      });
    }
    // Fallback: windowed row fetch + JS
    const rangeResult = await fetchPurchasesForRange(range, db);
    if (!rangeResult.ok) return rangeResult;
    return ok(buildSummary(rangeResult.data, openTotal, nStores));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load summary.");
  }
}

export async function getDashboardData(
  filters: Pick<ListFilters, "range"> = {},
  recentLimit = 5,
  client?: SupabaseClient,
): Promise<ServiceResult<DashboardData>> {
  try {
    const db = client ?? supabase;
    const range: DateRangePreset = filters.range ?? "all";
    const bounds = range !== "all" ? getDateRangeBounds(range) : null;
    const [rangeResult, openResult, nStores, rpcResult] = await Promise.all([
      fetchPurchasesForRange(range, db),
      fetchOpenPurchases(undefined, db),
      storeCount(db),
      timed("db.ledger.summary_rpc", () =>
        db.rpc("get_ledger_summary", {
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
        }),
      ),
    ]);
    if (!rangeResult.ok) return rangeResult;
    if (!openResult.ok) return openResult;

    const inRange = rangeResult.data;
    const openAll = openResult.data;
    const openTotal = roundMoney(openAll.reduce((s, p) => s + p.balanceRemaining, 0));

    let summary: LedgerSummary;
    if (!rpcResult.error && rpcResult.data) {
      const row = rpcResult.data as {
        totalSpent: number | string;
        totalPaid: number | string;
        purchaseCount: number | string;
        paidCount: number | string;
        partialCount: number | string;
        creditCount: number | string;
      };
      summary = {
        totalSpent: roundMoney(Number(row.totalSpent) || 0),
        totalPaid: roundMoney(Number(row.totalPaid) || 0),
        totalCredit: openTotal,
        openBalances: openTotal,
        purchaseCount: Number(row.purchaseCount) || 0,
        storeCount: nStores,
        paidCount: Number(row.paidCount) || 0,
        partialCount: Number(row.partialCount) || 0,
        creditCount: Number(row.creditCount) || 0,
      };
    } else {
      summary = buildSummary(inRange, openTotal, nStores);
    }

    // Recent = most recent in window (already filtered server-side by range).
    const recent = [...inRange].sort((a, b) => b.date.localeCompare(a.date)).slice(0, recentLimit);

    return ok({
      summary,
      openTotal,
      openCount: openAll.length,
      needsAttention: openAll.slice(0, 3),
      recentPurchases: recent,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load dashboard.");
  }
}

export async function getReportData(
  filters: Pick<ListFilters, "range"> = {},
  client?: SupabaseClient,
): Promise<ServiceResult<ReportData>> {
  try {
    const db = client ?? supabase;
    const range: DateRangePreset = filters.range ?? "all";
    const bounds = range !== "all" ? getDateRangeBounds(range) : null;
    const [rangeResult, openAllResult, nStores, rpcResult] = await Promise.all([
      fetchPurchasesForRange(range, db),
      fetchOpenPurchases(undefined, db),
      storeCount(db),
      timed("db.ledger.summary_rpc", () =>
        db.rpc("get_ledger_summary", {
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
        }),
      ),
    ]);
    if (!rangeResult.ok) return rangeResult;
    if (!openAllResult.ok) return openAllResult;

    const inRange = rangeResult.data;
    const openAll = openAllResult.data;
    const openTotal = roundMoney(openAll.reduce((s, p) => s + p.balanceRemaining, 0));

    let summary: LedgerSummary;
    if (!rpcResult.error && rpcResult.data) {
      const row = rpcResult.data as {
        totalSpent: number | string;
        totalPaid: number | string;
        purchaseCount: number | string;
        paidCount: number | string;
        partialCount: number | string;
        creditCount: number | string;
      };
      summary = {
        totalSpent: roundMoney(Number(row.totalSpent) || 0),
        totalPaid: roundMoney(Number(row.totalPaid) || 0),
        totalCredit: openTotal,
        openBalances: openTotal,
        purchaseCount: Number(row.purchaseCount) || 0,
        storeCount: nStores,
        paidCount: Number(row.paidCount) || 0,
        partialCount: Number(row.partialCount) || 0,
        creditCount: Number(row.creditCount) || 0,
      };
    } else {
      summary = buildSummary(inRange, openTotal, nStores);
    }

    return ok({
      summary,
      topStores: topStoresBySpend(inRange, 5),
      openPurchases: openAll.slice(0, 5),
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
  client?: SupabaseClient,
): Promise<ServiceResult<SettlePurchasesResult>> {
  try {
    const db = client ?? supabase;
    if (!purchaseIds.length) {
      return err("Select at least one trip to clear.");
    }

    const { data, error } = await timed(
      "db.ledger.settle_rpc",
      () =>
        db.rpc("settle_purchases", {
          p_purchase_ids: purchaseIds,
          p_payment_date: date,
        }),
      { ids: purchaseIds.length },
    );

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
