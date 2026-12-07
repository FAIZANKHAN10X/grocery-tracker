import type {
  DashboardData,
  DateRangePreset,
  LedgerSummary,
  ListFilters,
  PurchaseWithStore,
  ReportData,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { err, ok, type ServiceResult } from "../result";
import type { SupabaseClient } from "@supabase/supabase-js";
import { timed } from "@/lib/perf";
import { mapPurchaseWithStore, type DbPurchase } from "./mappers";
import {
  buildSummary,
  mapOpenBalances,
  sumOpenBalances,
  topStoresFromSpendRows,
  type OpenBalance,
  type OpenBalanceRow,
  type StoreSpendRowDb,
} from "./ledger-aggregates";
import { fetchAllPages } from "./paginate";

/**
 * Analytics rows only need item names for labels/previews. Prices,
 * quantities and per-line timestamps are dead payload on these screens.
 */
const PURCHASE_SELECT_LITE = `
  *,
  purchase_items ( id, name ),
  stores ( id, name )
`;

/**
 * Projection for top-store aggregation. No item rows, no notes, no receipt
 * metadata — only the columns the grouping actually consumes.
 */
const STORE_SPEND_SELECT = `
  store_id,
  total_amount,
  balance_remaining,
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
 * window transfers. Used by summary/report/dashboard fallbacks and bounded
 * recent-trip reads — avoids fetching entire history when the user views
 * "week" or "month".
 */
async function fetchPurchasesForRange(
  range: DateRangePreset,
  client?: SupabaseClient,
  options: { limit?: number } = {},
): Promise<ServiceResult<PurchaseWithStore[]>> {
  const db = client ?? supabase;
  const bounds = range !== "all" ? getDateRangeBounds(range) : null;

  if (options.limit !== undefined) {
    // Bounded display read: one deterministic query, no full-set semantics.
    let query = db.from("purchases").select(PURCHASE_SELECT_LITE);
    if (bounds) {
      query = query
        .gte("purchase_date", bounds.start)
        .lte("purchase_date", bounds.end);
    }
    query = query
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(Math.max(0, options.limit));
    const { data, error } = await timed("db.ledger.range_purchases", () => query);
    if (error) return err(error.message);
    return ok((data as DbPurchase[]).map(mapPurchaseWithStore));
  }

  // Full-set fallback (summary/report when the RPC is unavailable): walk every
  // page so a PostgREST row cap cannot silently truncate the totals.
  const result = await timed("db.ledger.range_purchases", () =>
    fetchAllPages<DbPurchase>((from, to) => {
      let query = db
        .from("purchases")
        .select(PURCHASE_SELECT_LITE, { count: "exact" });
      if (bounds) {
        query = query
          .gte("purchase_date", bounds.start)
          .lte("purchase_date", bounds.end);
      }
      return query
        .order("purchase_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to);
    }),
  );
  if (result.error) return err(result.error.message);
  return ok(result.data.map(mapPurchaseWithStore));
}

/** Bounded open-trip read. Callers always pass a limit for display lists. */
async function fetchOpenPurchases(
  limit: number,
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseWithStore[]>> {
  const db = client ?? supabase;
  const query = db
    .from("purchases")
    .select(PURCHASE_SELECT_LITE)
    .gt("balance_remaining", 0)
    .order("balance_remaining", { ascending: false })
    .order("id", { ascending: true })
    .limit(Math.max(0, limit));
  const { data, error } = await timed("db.ledger.open_purchases", () => query);
  if (error) return err(error.message);
  return ok((data as DbPurchase[]).map(mapPurchaseWithStore));
}

/**
 * Two-column projection of every open trip. This is the lightweight global
 * set used for the all-time outstanding total and open count. It never
 * transfers purchase items, notes or store joins.
 *
 * Read in deterministic pages so the outstanding total is complete even when
 * there are more open trips than PostgREST returns in one response.
 */
async function fetchOpenBalances(
  client?: SupabaseClient,
): Promise<ServiceResult<OpenBalance[]>> {
  const db = client ?? supabase;
  const result = await timed("db.ledger.open_balances", () =>
    fetchAllPages<OpenBalanceRow>((from, to) =>
      db
        .from("purchases")
        .select("id, balance_remaining", { count: "exact" })
        .gt("balance_remaining", 0)
        .order("balance_remaining", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to),
    ),
  );
  if (result.error) return err(result.error.message);
  return ok(mapOpenBalances(result.data));
}

/**
 * Range projection for top-store aggregation. Only the grouping columns and
 * the store label are transferred; item rows are deliberately omitted.
 * Read in deterministic pages so every in-range purchase contributes to the
 * ranking.
 */
async function fetchStoreSpendRows(
  range: DateRangePreset,
  client?: SupabaseClient,
): Promise<ServiceResult<StoreSpendRowDb[]>> {
  const db = client ?? supabase;
  const bounds = range !== "all" ? getDateRangeBounds(range) : null;
  const result = await timed("db.ledger.store_spend", () =>
    fetchAllPages<StoreSpendRowDb>((from, to) => {
      let query = db
        .from("purchases")
        .select(STORE_SPEND_SELECT, { count: "exact" });
      if (bounds) {
        query = query
          .gte("purchase_date", bounds.start)
          .lte("purchase_date", bounds.end);
      }
      return query.order("id", { ascending: true }).range(from, to);
    }),
  );
  if (result.error) return err(result.error.message);
  return ok(result.data);
}

type SummaryRpcRow = {
  totalSpent: number | string;
  totalPaid: number | string;
  purchaseCount: number | string;
  paidCount: number | string;
  partialCount: number | string;
  creditCount: number | string;
};

function summaryFromRpc(
  row: SummaryRpcRow,
  openTotal: number,
  storesCount: number,
): LedgerSummary {
  return {
    totalSpent: roundMoney(Number(row.totalSpent) || 0),
    totalPaid: roundMoney(Number(row.totalPaid) || 0),
    totalCredit: openTotal,
    openBalances: openTotal,
    purchaseCount: Number(row.purchaseCount) || 0,
    storeCount: storesCount,
    paidCount: Number(row.paidCount) || 0,
    partialCount: Number(row.partialCount) || 0,
    creditCount: Number(row.creditCount) || 0,
  };
}

export async function getLedgerSummary(
  filters: Pick<ListFilters, "range"> = {},
  client?: SupabaseClient,
): Promise<ServiceResult<LedgerSummary>> {
  try {
    const db = client ?? supabase;
    const range: DateRangePreset = filters.range ?? "all";
    const bounds = range !== "all" ? getDateRangeBounds(range) : null;
    const [rpcResult, openBalancesResult, nStores] = await Promise.all([
      timed("db.ledger.summary_rpc", () =>
        db.rpc("get_ledger_summary", {
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
        }),
      ),
      fetchOpenBalances(db),
      storeCount(db),
    ]);
    if (!openBalancesResult.ok) return openBalancesResult;
    const openTotal = sumOpenBalances(openBalancesResult.data);

    if (!rpcResult.error && rpcResult.data) {
      return ok(
        summaryFromRpc(rpcResult.data as SummaryRpcRow, openTotal, nStores),
      );
    }
    // Fallback: windowed lightweight row fetch + JS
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
    const limit = Math.max(0, recentLimit);

    const [rpcResult, openBalancesResult, attentionResult, recentResult, nStores] =
      await Promise.all([
        timed("db.ledger.summary_rpc", () =>
          db.rpc("get_ledger_summary", {
            p_start: bounds?.start ?? null,
            p_end: bounds?.end ?? null,
          }),
        ),
        fetchOpenBalances(db),
        fetchOpenPurchases(3, db),
        fetchPurchasesForRange(range, db, { limit }),
        storeCount(db),
      ]);
    if (!openBalancesResult.ok) return openBalancesResult;
    if (!attentionResult.ok) return attentionResult;
    if (!recentResult.ok) return recentResult;

    const openTotal = sumOpenBalances(openBalancesResult.data);
    const openCount = openBalancesResult.data.length;

    let summary: LedgerSummary;
    if (!rpcResult.error && rpcResult.data) {
      summary = summaryFromRpc(
        rpcResult.data as SummaryRpcRow,
        openTotal,
        nStores,
      );
    } else {
      // RPC unavailable: lightweight full-window fetch, same JS rules.
      const rangeResult = await fetchPurchasesForRange(range, db);
      if (!rangeResult.ok) return rangeResult;
      summary = buildSummary(rangeResult.data, openTotal, nStores);
    }

    return ok({
      summary,
      openTotal,
      openCount,
      needsAttention: attentionResult.data,
      recentPurchases: recentResult.data,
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
    const [rpcResult, openBalancesResult, openListResult, spendRowsResult, nStores] =
      await Promise.all([
        timed("db.ledger.summary_rpc", () =>
          db.rpc("get_ledger_summary", {
            p_start: bounds?.start ?? null,
            p_end: bounds?.end ?? null,
          }),
        ),
        fetchOpenBalances(db),
        fetchOpenPurchases(5, db),
        fetchStoreSpendRows(range, db),
        storeCount(db),
      ]);
    if (!openBalancesResult.ok) return openBalancesResult;
    if (!openListResult.ok) return openListResult;
    if (!spendRowsResult.ok) return spendRowsResult;

    const openTotal = sumOpenBalances(openBalancesResult.data);

    let summary: LedgerSummary;
    if (!rpcResult.error && rpcResult.data) {
      summary = summaryFromRpc(
        rpcResult.data as SummaryRpcRow,
        openTotal,
        nStores,
      );
    } else {
      const rangeResult = await fetchPurchasesForRange(range, db);
      if (!rangeResult.ok) return rangeResult;
      summary = buildSummary(rangeResult.data, openTotal, nStores);
    }

    return ok({
      summary,
      topStores: topStoresFromSpendRows(spendRowsResult.data, 5),
      openPurchases: openListResult.data,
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
