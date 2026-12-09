import type {
  CreatePurchaseInput,
  CreatePurchaseItemInput,
  ListFilters,
  Purchase,
  PurchaseDetail,
  PurchaseItem,
  PurchaseWithStore,
  UpdatePurchaseInput,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { timed } from "@/lib/perf";
import { getDateRangeBounds } from "@/utils/dateRange";
import {
  normalizePurchaseItem,
  roundMoney,
  sumItemPrices,
} from "@/utils/money";
import { err, ok, type ServiceResult } from "../result";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mapPayment,
  mapPurchaseWithStore,
  type DbPayment,
  type DbPurchase,
} from "./mappers";
import {
  mapOpenBalances,
  resolveLedgerPage,
  sumOpenBalances,
  type OpenBalance,
  type OpenBalanceRow,
} from "./ledger-aggregates";
import { chunkIds, fetchAllPages, SUPABASE_PAGE_SIZE } from "./paginate";

/**
 * Pagination for purchase lists. Offset pagination is used because ordering
 * is by `purchase_date` (non-unique) plus stable `id` tiebreaker; it is
 * simple, deterministic, and sufficient for a single-writer personal ledger
 * expected to stay well under ~5k rows. Page size is explicit so callers
 * and empty-state handling remain predictable.
 */
export const PURCHASE_PAGE_SIZE = 20;

export type PaginatedPurchases = {
  items: PurchaseWithStore[];
  count: number | null;
  hasMore: boolean;
  page: number;
  pageSize: number;
};

/**
 * Ledger page payload. `balances` is the complete matching open set, so
 * totals and selection are dataset-wide; `items` is only the requested page.
 * Every page is reachable, individually selectable and inspectable.
 */
export type LedgerOpenData = {
  /** Display-ready open trips for the requested page (largest balance first). */
  items: PurchaseWithStore[];
  /** Every matching open trip as id + balance (for totals and selection). */
  balances: OpenBalance[];
  /** Sum of every matching open balance, not just `items`. */
  totalOwing: number;
  /** Number of matching open trips. */
  openCount: number;
  /** Resolved, clamped page index (0-based). */
  page: number;
  /** Resolved page size. */
  pageSize: number;
  /** True when a page exists after `page`. */
  hasMore: boolean;
};

/**
 * Pure assembly step for the ledger payload. Kept separate so financial
 * totals, dataset-wide selection and page slicing can be verified against
 * synthetic fixtures without a database.
 *
 * `rows` may contain only the requested page (the service fetches by id).
 * They are reordered to match the balance ordering, and any row that is no
 * longer open is omitted rather than shown with a contradictory balance.
 */
export function buildLedgerOpenData(
  rows: DbPurchase[],
  balanceRows: OpenBalanceRow[],
  pagination: { page?: number; pageSize?: number } = {},
): LedgerOpenData {
  const balances = mapOpenBalances(balanceRows);
  const resolved = resolveLedgerPage(
    balances.length,
    pagination.page,
    pagination.pageSize,
  );
  const byId = new Map(rows.map((row) => [row.id, row]));
  const items = balances
    .slice(resolved.from, resolved.to + 1)
    .map((balance) => {
      const row = byId.get(balance.id);
      if (!row) return undefined;
      // Display the balance from the same snapshot that produced the totals
      // and selection, not a possibly-staler row read.
      return mapPurchaseWithStore({
        ...row,
        balance_remaining: balance.balanceRemaining,
      });
    })
    .filter((item): item is PurchaseWithStore => Boolean(item));

  return {
    items,
    balances,
    totalOwing: sumOpenBalances(balances),
    openCount: balances.length,
    page: resolved.page,
    pageSize: resolved.pageSize,
    hasMore: resolved.hasMore,
  };
}

const PURCHASE_SELECT = `
  *,
  purchase_items (*),
  stores ( id, name )
`;

/**
 * List/analytics rows need item names only (labels, previews, search).
 * Prices/quantities/timestamps per historical line are dead payload here.
 */
const PURCHASE_SELECT_LITE = `
  *,
  purchase_items ( id, name ),
  stores ( id, name )
`;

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

function parseItems(
  rawItems: CreatePurchaseItemInput[],
): ServiceResult<PurchaseItem[]> {
  if (!rawItems.length) return err("Add at least one grocery item.");
  const normalized: PurchaseItem[] = [];
  for (const raw of rawItems) {
    const name = raw.name.trim();
    if (!name) return err("Each item needs a name.");
    const price = roundMoney(raw.price);
    if (!(price > 0)) return err(`“${name}” needs a price greater than zero.`);
    const quantity = raw.quantity && raw.quantity > 0 ? raw.quantity : 1;
    const unitPrice = roundMoney(
      raw.unitPrice && raw.unitPrice > 0 ? raw.unitPrice : price / quantity,
    );
    normalized.push(
      normalizePurchaseItem(
        { name, quantity, unitPrice, price },
        crypto.randomUUID(),
      ),
    );
  }
  return ok(normalized);
}

/** Wire format for item RPC params (DB column names). */
type ItemRowWire = {
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
};

function toWire(items: PurchaseItem[]): ItemRowWire[] {
  return items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    total_price: item.price,
  }));
}

async function ensureStoreId(
  input: Pick<CreatePurchaseInput, "storeId" | "newStoreName">,
  client?: SupabaseClient,
): Promise<ServiceResult<string | undefined>> {
  const db = client ?? supabase;
  if (input.storeId) {
    const { data, error } = await db
      .from("stores")
      .select("id")
      .eq("id", input.storeId)
      .maybeSingle();
    if (error) return err(error.message);
    if (!data) return err("Store not found.");
    return ok(data.id as string);
  }

  const newName = input.newStoreName?.trim();
  if (!newName) return ok(undefined);

  // Escape LIKE/ILIKE wildcards so names like "50% Off Dukaan" match literally.
  const pattern = newName.replace(/[\\%_]/g, "\\$&");

  // Case-insensitive match
  const { data: existing, error: findErr } = await db
    .from("stores")
    .select("id, name")
    .ilike("name", pattern);

  if (findErr) return err(findErr.message);
  const match = (existing ?? []).find(
    (s) => s.name.trim().toLowerCase() === newName.toLowerCase(),
  );
  if (match) return ok(match.id as string);

  const { data: created, error: createErr } = await db
    .from("stores")
    .insert({ name: newName })
    .select("id")
    .single();

  if (createErr) {
    if (createErr.code === "23505") {
      // race: unique violation — re-fetch
      const { data: again } = await db
        .from("stores")
        .select("id, name")
        .ilike("name", pattern);
      const m = (again ?? []).find(
        (s) => s.name.trim().toLowerCase() === newName.toLowerCase(),
      );
      if (m) return ok(m.id as string);
    }
    return err(createErr.message);
  }

  return ok(created.id as string);
}

async function fetchPurchasesByIds(
  ids: string[],
  client?: SupabaseClient,
): Promise<DbPurchase[]> {
  if (ids.length === 0) return [];
  const db = client ?? supabase;
  const all: DbPurchase[] = [];

  // Chunk the id list so `in(...)` stays within URL limits, and paginate each
  // chunk so a low PostgREST row cap cannot drop purchases.
  for (const chunk of chunkIds(ids)) {
    const result = await timed("db.purchases.by_ids", () =>
      fetchAllPages<DbPurchase>((from, to) =>
        db
          .from("purchases")
          .select(PURCHASE_SELECT_LITE, { count: "exact" })
          .in("id", chunk)
          .order("id", { ascending: true })
          .range(from, to),
      ),
    );
    if (result.error) throw new Error(result.error.message);
    all.push(...result.data);
  }

  return all;
}

function applyServerPurchaseFilters<Q>(query: Q, filters: ListFilters): Q {
  let q = query as unknown as {
    eq: (column: string, value: unknown) => typeof q;
    gt: (column: string, value: unknown) => typeof q;
    gte: (column: string, value: unknown) => typeof q;
    lte: (column: string, value: unknown) => typeof q;
  };
  if (filters.storeId) {
    q = q.eq("store_id", filters.storeId);
  }
  if (filters.openOnly) {
    q = q.gt("balance_remaining", 0);
  }
  if (filters.status && filters.status !== "all") {
    if (filters.status === "paid") q = q.eq("balance_remaining", 0);
    else if (filters.status === "credit") q = q.eq("amount_paid", 0);
    else if (filters.status === "partial")
      q = q.gt("balance_remaining", 0).gt("amount_paid", 0);
  }
  if (filters.range && filters.range !== "all") {
    const bounds = getDateRangeBounds(filters.range);
    if (bounds) q = q.gte("purchase_date", bounds.start).lte("purchase_date", bounds.end);
  }
  return q as unknown as Q;
}

export async function getPurchases(
  filters: ListFilters = {},
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseWithStore[]>> {
  const db = client ?? supabase;
  try {
    const search = filters.search?.trim();
    if (search) {
      // Dataset-level search via RPC — handles cross-table ILIKE correctly.
      // Walk every RPC page so "all matches" is not silently capped at 1000.
      const bounds = filters.range && filters.range !== "all" ? getDateRangeBounds(filters.range) : null;
      const ids: string[] = [];
      const seen = new Set<string>();
      let total = 0;
      let rpcPage = 0;

      for (;;) {
        const { data, error } = await timed("db.purchases.search_rpc", () =>
          db.rpc("search_purchases", {
            p_search: search,
            p_store_id: filters.storeId ?? null,
            p_start: bounds?.start ?? null,
            p_end: bounds?.end ?? null,
            p_status: filters.status ?? null,
            p_open_only: filters.openOnly ?? false,
            p_page: rpcPage,
            p_page_size: SUPABASE_PAGE_SIZE,
          }),
        );
        if (error) return err(error.message);

        const row = data as { ids: string[]; total: number };
        const pageIds = (row.ids ?? []) as string[];
        total = Number(row.total ?? 0);
        for (const id of pageIds) {
          if (!seen.has(id)) {
            seen.add(id);
            ids.push(id);
          }
        }
        if (ids.length >= total || pageIds.length === 0) break;
        rpcPage += 1;
      }

      // An empty page before the reported total means the RPC or a response
      // was incomplete. Never present a partial search as the full result.
      if (ids.length < total) {
        return err(
          "Search returned an incomplete result. Please try again.",
        );
      }

      const dbRows = await fetchPurchasesByIds(ids, db);
      // Reorder to RPC order (ids are already ordered)
      const byId = new Map(dbRows.map((r) => [r.id as string, r]));
      const ordered = ids
        .map((id) => byId.get(id))
        .filter(Boolean) as DbPurchase[];
      const list = ordered.map(mapPurchaseWithStore);
      return ok(list);
    }

    const orderByBalance = Boolean(filters.openOnly);
    const result = await timed("db.purchases.list", () =>
      fetchAllPages<DbPurchase>((from, to) => {
        let query = db
          .from("purchases")
          .select(PURCHASE_SELECT_LITE, { count: "exact" });
        query = applyServerPurchaseFilters(query, filters);
        if (orderByBalance) {
          query = query
            .order("balance_remaining", { ascending: false })
            .order("purchase_date", { ascending: false })
            .order("id", { ascending: true });
        } else {
          query = query
            .order("purchase_date", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: true });
        }
        return query.range(from, to);
      }),
    );

    if (result.error) return err(result.error.message);

    const list = result.data.map(mapPurchaseWithStore);
    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load purchases.");
  }
}

/**
 * Ledger read path.
 *
 * `balances` is the complete matching open set, read in deterministic pages
 * so PostgREST's row cap cannot truncate the outstanding total or the
 * selectable set. `items` is one display page (lite item rows) fetched by id
 * from that same balance snapshot. Every page is individually accessible,
 * and selection state can span pages.
 */
export async function getLedgerOpenData(
  filters: ListFilters = {},
  pagination: { page?: number; pageSize?: number } = {},
  client?: SupabaseClient,
): Promise<ServiceResult<LedgerOpenData>> {
  const db = client ?? supabase;
  const openFilters: ListFilters = { ...filters, openOnly: true };

  try {
    const balancesResult = await timed("db.ledger.open_balances", () =>
      fetchAllPages<OpenBalanceRow>((from, to) => {
        let query = db
          .from("purchases")
          .select("id, balance_remaining", { count: "exact" });
        query = applyServerPurchaseFilters(query, openFilters);
        return query
          .order("balance_remaining", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to);
      }),
    );
    if (balancesResult.error) return err(balancesResult.error.message);

    const balanceRows = balancesResult.data;
    const resolved = resolveLedgerPage(
      balanceRows.length,
      pagination.page,
      pagination.pageSize,
    );
    const pageIds = balanceRows
      .slice(resolved.from, resolved.to + 1)
      .map((row) => row.id);
    const rows = await fetchPurchasesByIds(pageIds, db);

    return ok(buildLedgerOpenData(rows, balanceRows, pagination));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load ledger.");
  }
}

export async function getPurchasesPage(
  filters: ListFilters = {},
  pagination: { page?: number; pageSize?: number } = {},
  client?: SupabaseClient,
): Promise<ServiceResult<PaginatedPurchases>> {
  const db = client ?? supabase;
  try {
    const page = Math.max(0, pagination.page ?? 0);
    const pageSize = pagination.pageSize ?? PURCHASE_PAGE_SIZE;
    const search = filters.search?.trim();

    if (search) {
      const bounds = filters.range && filters.range !== "all" ? getDateRangeBounds(filters.range) : null;
      const { data, error } = await timed("db.purchases.search_page_rpc", () =>
        db.rpc("search_purchases", {
          p_search: search,
          p_store_id: filters.storeId ?? null,
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
          p_status: filters.status ?? null,
          p_open_only: filters.openOnly ?? false,
          p_page: page,
          p_page_size: pageSize,
        }),
      );
      if (error) return err(error.message);
      const row = data as { ids: string[]; total: number };
      const ids = (row.ids ?? []) as string[];
      const total = Number(row.total ?? 0);
      const dbRows = await fetchPurchasesByIds(ids, db);
      const byId = new Map(dbRows.map((r) => [r.id as string, r]));
      const ordered = ids.map((id) => byId.get(id)).filter(Boolean) as DbPurchase[];
      const items = ordered.map(mapPurchaseWithStore);
      const hasMore = page * pageSize + ids.length < total;
      return ok({ items, count: total, hasMore, page, pageSize });
    }

    const from = page * pageSize;
    const to = from + pageSize - 1;
    const orderByBalance = Boolean(filters.openOnly);

    // The list footer renders "x of N", so the exact count is product
    // behaviour. `pageSize + 1` would remove the N and is intentionally not
    // used here.
    let query = db
      .from("purchases")
      .select(PURCHASE_SELECT_LITE, { count: "exact" });
    query = applyServerPurchaseFilters(query, filters);
    if (orderByBalance) {
      query = query
        .order("balance_remaining", { ascending: false })
        .order("purchase_date", { ascending: false })
        .order("id", { ascending: true });
    } else {
      query = query
        .order("purchase_date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
    }
    query = query.range(from, to);

    const { data, error, count } = await timed("db.purchases.page", () =>
      query,
    );
    if (error) return err(error.message);

    const items = (data as DbPurchase[]).map(mapPurchaseWithStore);
    const hasMore = count != null ? from + pageSize < count : (data as unknown[]).length === pageSize;

    return ok({ items, count: count ?? null, hasMore, page, pageSize });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load purchases.");
  }
}

export async function getPurchaseById(
  id: string,
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseWithStore | null>> {
  const db = client ?? supabase;
  try {
    const { data, error } = await timed("db.purchases.by_id", () =>
      db
        .from("purchases")
        .select(PURCHASE_SELECT)
        .eq("id", id)
        .maybeSingle(),
    );

    if (error) return err(error.message);
    if (!data) return ok(null);
    return ok(mapPurchaseWithStore(data as DbPurchase));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load purchase.");
  }
}

/**
 * Purchase + payments are independent RLS-scoped reads, so they run in
 * parallel instead of a sequential waterfall. Ownership is still enforced by
 * RLS on both tables and by the caller's server authorisation.
 */
export async function getPurchaseDetail(
  id: string,
  client?: SupabaseClient,
): Promise<ServiceResult<PurchaseDetail | null>> {
  const db = client ?? supabase;
  try {
    const [purchaseResult, payResult] = await Promise.all([
      timed("detail.purchase", () => getPurchaseById(id, db)),
      timed("db.purchase_detail.payments", () =>
        fetchAllPages<DbPayment>((from, to) =>
          db
            .from("payments")
            .select("*", { count: "exact" })
            .eq("purchase_id", id)
            .order("payment_date", { ascending: true })
            .order("created_at", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to),
        ),
      ),
    ]);

    if (!purchaseResult.ok) return purchaseResult;
    if (!purchaseResult.data) return ok(null);
    if (payResult.error) return err(payResult.error.message);

    const payments = (payResult.data as DbPayment[])
      .map(mapPayment)
      .sort((a, b) => {
        const byDate = a.date.localeCompare(b.date);
        if (byDate !== 0) return byDate;
        return a.createdAt.localeCompare(b.createdAt);
      });

    return ok({
      purchase: purchaseResult.data,
      payments,
    });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to load purchase detail.",
    );
  }
}

export async function createPurchase(
  input: CreatePurchaseInput,
  client?: SupabaseClient,
): Promise<ServiceResult<Purchase>> {
  try {
    const db = client ?? supabase;
    const itemsResult = parseItems(input.items);
    if (!itemsResult.ok) return itemsResult;
    const items = itemsResult.data;

    const totalAmount = sumItemPrices(items);
    if (!(totalAmount > 0)) {
      return err("Purchase total must be greater than zero.");
    }

    const storeResult = await ensureStoreId(input, db);
    if (!storeResult.ok) return storeResult;

    const paidResult = resolveAmountPaid(
      input.paymentMode,
      totalAmount,
      input.amountPaid,
    );
    if (!paidResult.ok) return paidResult;

    // Atomic: purchase + items + initial payment in one transaction.
    const { data: purchaseId, error: rpcErr } = await timed(
      "db.purchases.create_rpc",
      () =>
        db.rpc("create_purchase_with_items", {
          p_store_id: storeResult.data ?? null,
          p_purchase_date: input.date,
          p_items: toWire(items),
          p_initial_payment: paidResult.data,
          p_notes: input.notes?.trim() || null,
        }),
      { items: items.length },
    );

    if (rpcErr) return err(rpcErr.message);

    // Reload via same client to respect RLS
    const { data, error } = await db
      .from("purchases")
      .select(PURCHASE_SELECT)
      .eq("id", purchaseId as string)
      .maybeSingle();
    if (error) return err(error.message);
    if (!data) return err("Failed to reload purchase.");
    return ok(mapPurchaseWithStore(data as DbPurchase));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to create purchase.");
  }
}

export async function updatePurchase(
  id: string,
  input: UpdatePurchaseInput,
  client?: SupabaseClient,
): Promise<ServiceResult<Purchase>> {
  try {
    const db = client ?? supabase;
    const existingResult = await getPurchaseById(id, db);
    if (!existingResult.ok) return existingResult;
    if (!existingResult.data) return err("Purchase not found.");
    const existing = existingResult.data;

    let storeId = existing.storeId;
    if (input.storeId === null) {
      storeId = undefined;
    } else if (input.storeId !== undefined) {
      const { data: store, error } = await db
        .from("stores")
        .select("id")
        .eq("id", input.storeId)
        .maybeSingle();
      if (error) return err(error.message);
      if (!store) return err("Store not found.");
      storeId = store.id as string;
    }

    if (input.items) {
      // Atomic item replacement; server rejects totals below what is paid.
      const parsed = parseItems(input.items);
      if (!parsed.ok) return parsed;

      const { error: rpcErr } = await db.rpc("replace_purchase_items", {
        p_purchase_id: id,
        p_items: toWire(parsed.data),
      });
      if (rpcErr) return err(rpcErr.message);
    }

    const notes =
      input.notes === null
        ? null
        : input.notes !== undefined
          ? input.notes.trim() || null
          : (existing.notes ?? null);

    // Meta-only patch (single statement — no torn-write risk). Settlement
    // fields are owned by the RPCs, never by meta edits.
    const { error: uErr } = await db
      .from("purchases")
      .update({
        store_id: storeId ?? null,
        ...(input.date !== undefined ? { purchase_date: input.date } : {}),
        notes,
      })
      .eq("id", id);

    if (uErr) return err(uErr.message);

    const full = await getPurchaseById(id, db);
    if (!full.ok) return full;
    if (!full.data) return err("Purchase not found.");
    return ok(full.data);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to update purchase.");
  }
}

export async function deletePurchase(
  id: string,
  client?: SupabaseClient,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const db = client ?? supabase;
    const { error } = await db.from("purchases").delete().eq("id", id);
    if (error) return err(error.message);
    return ok({ id });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to delete purchase.");
  }
}

/** Standalone item helpers (transactional RPCs; totals always recomputed). */

export async function createPurchaseItem(
  purchaseId: string,
  input: CreatePurchaseItemInput,
): Promise<ServiceResult<PurchaseItem>> {
  try {
    const parsed = parseItems([input]);
    if (!parsed.ok) return parsed;
    const item = parsed.data[0]!;

    const { data, error } = await supabase
      .rpc("add_purchase_item", {
        p_purchase_id: purchaseId,
        p_name: item.name,
        p_quantity: item.quantity,
        p_unit_price: item.unitPrice,
        p_total_price: item.price,
      })
      .single();

    if (error) return err(error.message);

    const row = data as { id: string };
    return ok({ ...item, id: row.id });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to create purchase item.",
    );
  }
}

export async function updatePurchaseItem(
  itemId: string,
  input: CreatePurchaseItemInput,
): Promise<ServiceResult<PurchaseItem>> {
  try {
    const parsed = parseItems([input]);
    if (!parsed.ok) return parsed;
    const item = parsed.data[0]!;

    const { data, error } = await supabase
      .rpc("update_purchase_item", {
        p_item_id: itemId,
        p_name: item.name,
        p_quantity: item.quantity,
        p_unit_price: item.unitPrice,
        p_total_price: item.price,
      })
      .single();

    if (error) return err(error.message);

    const row = data as { id: string };
    return ok({ ...item, id: row.id });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to update purchase item.",
    );
  }
}

export async function deletePurchaseItem(
  itemId: string,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const { data, error } = await supabase.rpc("delete_purchase_item", {
      p_item_id: itemId,
    });
    if (error) return err(error.message);
    return ok({ id: data as string });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to delete purchase item.",
    );
  }
}
