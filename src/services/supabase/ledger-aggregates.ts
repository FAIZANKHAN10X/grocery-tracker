import type {
  LedgerSummary,
  PurchaseWithStore,
  StoreSpendRow,
} from "@/types";
import { roundMoney } from "@/utils/money";

/** Default page size for the ledger list. */
export const LEDGER_PAGE_SIZE = 20;
/** Upper bound so a caller cannot request an unbounded page. */
export const LEDGER_MAX_PAGE_SIZE = 100;

export type LedgerPage = {
  page: number;
  pageSize: number;
  from: number;
  to: number;
  pageCount: number;
  hasMore: boolean;
};

/**
 * Resolve a requested ledger page against the true open count.
 *
 * Pages are clamped so a stale page number (for example after settlement)
 * still returns the last valid page instead of an empty list. `to` is
 * inclusive, matching `Array.prototype.slice`.
 */
export function resolveLedgerPage(
  openCount: number,
  page = 0,
  pageSize = LEDGER_PAGE_SIZE,
): LedgerPage {
  const size = Math.min(
    Math.max(1, Math.trunc(pageSize)),
    LEDGER_MAX_PAGE_SIZE,
  );
  const count = Math.max(0, Math.trunc(openCount));
  const pageCount = Math.max(1, Math.ceil(count / size));
  const safePage = Math.min(Math.max(0, Math.trunc(page)), pageCount - 1);
  const from = safePage * size;
  const to = from + size - 1;

  return {
    page: safePage,
    pageSize: size,
    from,
    to,
    pageCount,
    hasMore: to + 1 < count,
  };
}

/**
 * Pure aggregation helpers shared by the dashboard, reports and ledger.
 *
 * Keeping these free of Supabase types makes the financial rules testable
 * against synthetic fixtures and guarantees the SQL-backed and fallback paths
 * use exactly the same rounding and grouping semantics.
 */

/** Summary over an in-range purchase set, plus the all-time open total. */
export function buildSummary(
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

/** Top stores by spend from full purchase rows (fallback path). */
export function topStoresBySpend(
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

export type StoreSpendRowDb = {
  store_id: string | null;
  total_amount: number | string;
  balance_remaining: number | string;
  /**
   * PostgREST types a many-to-one embed as an array in generated types but
   * returns a single object at runtime. Accept both so the grouping cannot
   * silently fall back to "Unknown" on either shape.
   */
  stores?:
    | { id: string; name: string }
    | { id: string; name: string }[]
    | null;
};

/**
 * Top stores by spend from a lightweight range projection
 * (`store_id, total_amount, balance_remaining, stores(name)`).
 *
 * This is the same grouping and rounding as `topStoresBySpend`, without
 * transferring item rows or other purchase columns.
 */
export function topStoresFromSpendRows(
  rows: StoreSpendRowDb[],
  limit = 5,
): StoreSpendRow[] {
  const byStore = new Map<
    string,
    { name: string; spent: number; credit: number; count: number }
  >();

  for (const row of rows) {
    if (!row.store_id) continue;
    const store = Array.isArray(row.stores) ? row.stores[0] : row.stores;
    const name = store?.name ?? "Unknown";
    const cur = byStore.get(row.store_id) ?? {
      name,
      spent: 0,
      credit: 0,
      count: 0,
    };
    cur.spent += Number(row.total_amount) || 0;
    cur.credit += Number(row.balance_remaining) || 0;
    cur.count += 1;
    byStore.set(row.store_id, cur);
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

export type OpenBalanceRow = {
  id: string;
  balance_remaining: number | string;
};

export type OpenBalance = {
  id: string;
  balanceRemaining: number;
};

/** Map lightweight `id, balance_remaining` rows to domain balances. */
export function mapOpenBalances(rows: OpenBalanceRow[]): OpenBalance[] {
  return rows.map((row) => ({
    id: row.id,
    balanceRemaining: roundMoney(Number(row.balance_remaining) || 0),
  }));
}

/** All-time (or filter-scoped) outstanding balance across every open trip. */
export function sumOpenBalances(balances: OpenBalance[]): number {
  return roundMoney(balances.reduce((sum, row) => sum + row.balanceRemaining, 0));
}

/** Keep only ids that are still in the authoritative open-balance set. */
export function filterSelectedBalances(
  balances: OpenBalance[],
  selectedIds: ReadonlySet<string>,
): OpenBalance[] {
  return balances.filter((row) => selectedIds.has(row.id));
}

export type LedgerSelectionSummary = {
  selectedBalances: OpenBalance[];
  selectedCount: number;
  totalDue: number;
  allSelected: boolean;
  selectedOnPage: number;
};

/**
 * Selection state is always intersected with the latest balance snapshot, so
 * a trip that was paid in another tab cannot remain selected or contribute a
 * stale amount to the confirmation total.
 */
export function summarizeLedgerSelection(
  balances: OpenBalance[],
  selectedIds: ReadonlySet<string>,
  pageIds: readonly string[],
): LedgerSelectionSummary {
  const selectedBalances = filterSelectedBalances(balances, selectedIds);
  const pageSet = new Set(pageIds);

  return {
    selectedBalances,
    selectedCount: selectedBalances.length,
    totalDue: roundMoney(
      selectedBalances.reduce((sum, row) => sum + row.balanceRemaining, 0),
    ),
    allSelected:
      balances.length > 0 && selectedBalances.length === balances.length,
    selectedOnPage: selectedBalances.filter((row) => pageSet.has(row.id))
      .length,
  };
}
