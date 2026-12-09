import type {
  CreatePaymentInput,
  ListFilters,
  Payment,
  PaymentWithDetails,
  UpdatePaymentInput,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { timed } from "@/lib/perf";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mapPayment,
  mapPurchaseWithStore,
  type DbPayment,
  type DbPurchase,
} from "./mappers";
import { chunkIds, fetchAllPages, SUPABASE_PAGE_SIZE } from "./paginate";

export const PAYMENT_PAGE_SIZE = 20;

export type PaginatedPayments = {
  items: PaymentWithDetails[];
  count: number | null;
  hasMore: boolean;
  page: number;
  pageSize: number;
};

const PAYMENT_SELECT_WITH_PURCHASE = `
  *,
  purchases (
    id,
    store_id,
    purchase_date,
    total_amount,
    amount_paid,
    balance_remaining,
    notes,
    created_at,
    purchase_items ( id, name ),
    stores ( id, name )
  )
`;

const PAYMENT_SELECT_WITH_PURCHASE_INNER = `
  *,
  purchases!inner (
    id,
    store_id,
    purchase_date,
    total_amount,
    amount_paid,
    balance_remaining,
    notes,
    created_at,
    purchase_items ( id, name ),
    stores ( id, name )
  )
`;

async function fetchPaymentsByIds(
  ids: string[],
  client?: SupabaseClient,
): Promise<DbPayment[]> {
  if (ids.length === 0) return [];
  // Use the non-inner select; ids are already filtered by store via RPC.
  const db = client ?? supabase;
  const rows: (DbPayment & { purchases: DbPurchase | null })[] = [];

  // Chunk ids so `in(...)` stays within URL limits, and page each chunk so a
  // low PostgREST row cap cannot drop payments.
  for (const chunk of chunkIds(ids)) {
    const result = await timed("db.payments.by_ids", () =>
      fetchAllPages<DbPayment & { purchases: DbPurchase | null }>((from, to) =>
        db
          .from("payments")
          .select(PAYMENT_SELECT_WITH_PURCHASE, { count: "exact" })
          .in("id", chunk)
          .order("id", { ascending: true })
          .range(from, to),
      ),
    );
    if (result.error) throw new Error(result.error.message);
    rows.push(...result.data);
  }

  // Preserve RPC order (payment_date desc) by ordering client-side via ids
  const byId = new Map(rows.map((row) => [row.id as string, row]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as unknown as DbPayment[];
}

export async function getPayments(
  filters: ListFilters = {},
  client?: SupabaseClient,
): Promise<ServiceResult<PaymentWithDetails[]>> {
  try {
    const db = client ?? supabase;
    const search = filters.search?.trim();
    if (search) {
      const bounds = filters.range && filters.range !== "all" ? getDateRangeBounds(filters.range) : null;
      const ids: string[] = [];
      const seen = new Set<string>();
      let total = 0;
      let rpcPage = 0;

      // Walk every RPC page so "all matches" is not silently capped at 1000.
      for (;;) {
        const { data, error } = await timed("db.payments.search_rpc", () =>
          db.rpc("search_payments", {
            p_search: search,
            p_store_id: filters.storeId ?? null,
            p_start: bounds?.start ?? null,
            p_end: bounds?.end ?? null,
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

      const dbRows = await fetchPaymentsByIds(ids, db) as unknown as (DbPayment & { purchases: DbPurchase | null })[];
      const list: PaymentWithDetails[] = dbRows.map((r) => {
        const rowAny = r as unknown as DbPayment & { purchases: DbPurchase | null };
        const payment = mapPayment(rowAny as DbPayment);
        const purchaseRow = (rowAny as unknown as { purchases: DbPurchase | null }).purchases;
        const purchase = purchaseRow ? mapPurchaseWithStore(purchaseRow) : null;
        return {
          ...payment,
          purchaseLabel: purchase ? purchaseLabel(purchase) : "Unknown purchase",
          storeName: purchase?.storeName,
        };
      });
      return ok(list);
    }

    const useInner = Boolean(filters.storeId);
    const select = useInner ? PAYMENT_SELECT_WITH_PURCHASE_INNER : PAYMENT_SELECT_WITH_PURCHASE;
    const bounds =
      filters.range && filters.range !== "all"
        ? getDateRangeBounds(filters.range)
        : null;

    const result = await timed("db.payments.list", () =>
      fetchAllPages<DbPayment & { purchases: DbPurchase | null }>((from, to) => {
        let query = db
          .from("payments")
          .select(select, { count: "exact" });
        if (filters.storeId) {
          query = query.eq("purchases.store_id", filters.storeId);
        }
        if (bounds) {
          query = query
            .gte("payment_date", bounds.start)
            .lte("payment_date", bounds.end);
        }
        return query
          .order("payment_date", { ascending: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(from, to);
      }),
    );

    if (result.error) return err(result.error.message);

    const list: PaymentWithDetails[] = result.data.map((row) => {
      const payment = mapPayment(row as DbPayment);
      const purchaseRow = row.purchases as DbPurchase | null;
      const purchase = purchaseRow
        ? mapPurchaseWithStore(purchaseRow)
        : null;
      return {
        ...payment,
        purchaseLabel: purchase
          ? purchaseLabel(purchase)
          : "Unknown purchase",
        storeName: purchase?.storeName,
      };
    });

    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load payments.");
  }
}

export async function getPaymentsPage(
  filters: ListFilters = {},
  pagination: { page?: number; pageSize?: number } = {},
  client?: SupabaseClient,
): Promise<ServiceResult<PaginatedPayments>> {
  const db = client ?? supabase;
  try {
    const page = Math.max(0, pagination.page ?? 0);
    const pageSize = pagination.pageSize ?? PAYMENT_PAGE_SIZE;
    const search = filters.search?.trim();
    if (search) {
      const bounds = filters.range && filters.range !== "all" ? getDateRangeBounds(filters.range) : null;
      const { data, error } = await timed("db.payments.search_page_rpc", () =>
        db.rpc("search_payments", {
          p_search: search,
          p_store_id: filters.storeId ?? null,
          p_start: bounds?.start ?? null,
          p_end: bounds?.end ?? null,
          p_page: page,
          p_page_size: pageSize,
        }),
      );
      if (error) return err(error.message);
      const row = data as { ids: string[]; total: number };
      const ids = (row.ids ?? []) as string[];
      const total = Number(row.total ?? 0);
      const dbRows = await fetchPaymentsByIds(ids, db) as unknown as (DbPayment & { purchases: DbPurchase | null })[];
      const items: PaymentWithDetails[] = dbRows.map((r) => {
        const rowAny = r as unknown as DbPayment & { purchases: DbPurchase | null };
        const payment = mapPayment(rowAny as DbPayment);
        const purchaseRow = (rowAny as unknown as { purchases: DbPurchase | null }).purchases;
        const purchase = purchaseRow ? mapPurchaseWithStore(purchaseRow) : null;
        return {
          ...payment,
          purchaseLabel: purchase ? purchaseLabel(purchase) : "Unknown purchase",
          storeName: purchase?.storeName,
        };
      });
      const hasMore = page * pageSize + ids.length < total;
      return ok({ items, count: total, hasMore, page, pageSize });
    }

    const from = page * pageSize;
    const to = from + pageSize - 1;

    const useInner = Boolean(filters.storeId);
    const select = useInner ? PAYMENT_SELECT_WITH_PURCHASE_INNER : PAYMENT_SELECT_WITH_PURCHASE;
    // The list footer renders "x of N", so the exact count is product
    // behaviour. `pageSize + 1` would remove the N and is intentionally not
    // used here.
    let query = db.from("payments").select(select, { count: "exact" });

    if (filters.storeId) {
      query = query.eq("purchases.store_id", filters.storeId);
    }
    if (filters.range && filters.range !== "all") {
      const bounds = getDateRangeBounds(filters.range);
      if (bounds) query = query.gte("payment_date", bounds.start).lte("payment_date", bounds.end);
    }
    query = query
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, to);

    const { data, error, count } = await timed("db.payments.page", () =>
      query,
    );
    if (error) return err(error.message);

    const items: PaymentWithDetails[] = (data ?? []).map((row) => {
      const payment = mapPayment(row as DbPayment);
      const purchaseRow = row.purchases as DbPurchase | null;
      const purchase = purchaseRow ? mapPurchaseWithStore(purchaseRow) : null;
      return {
        ...payment,
        purchaseLabel: purchase ? purchaseLabel(purchase) : "Unknown purchase",
        storeName: purchase?.storeName,
      };
    });

    const hasMore = count != null ? from + pageSize < count : (data as unknown[]).length === pageSize;
    return ok({ items, count: count ?? null, hasMore, page, pageSize });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load payments.");
  }
}

export async function createPayment(
  input: CreatePaymentInput,
  client?: SupabaseClient,
): Promise<ServiceResult<Payment>> {
  try {
    const db = client ?? supabase;
    const amount = roundMoney(input.amount);
    if (!(amount > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    // Atomic insert + settlement resync (row-locked server-side).
    const { data, error } = await timed("db.payments.record_rpc", () =>
      db
        .rpc("record_payment", {
          p_purchase_id: input.purchaseId,
          p_amount: amount,
          p_payment_date: input.date,
          p_note: input.note?.trim() || null,
        })
        .single(),
    );

    if (error) return err(error.message);

    return ok(mapPayment(data as DbPayment));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to record payment.");
  }
}

export async function updatePayment(
  id: string,
  input: UpdatePaymentInput,
  client?: SupabaseClient,
): Promise<ServiceResult<Payment>> {
  try {
    const db = client ?? supabase;
    // Null params mean "leave unchanged"; note clearing is explicit.
    const nextAmount =
      input.amount !== undefined ? roundMoney(input.amount) : null;
    if (input.amount !== undefined && !(nextAmount! > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    const { data, error } = await db
      .rpc("update_payment_fields", {
        p_id: id,
        p_amount: nextAmount,
        p_payment_date: input.date ?? null,
        p_note: typeof input.note === "string" ? input.note : null,
        p_clear_note: input.note === null,
      })
      .single();

    if (error) return err(error.message);

    return ok(mapPayment(data as DbPayment));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to update payment.");
  }
}

export async function deletePayment(
  id: string,
  client?: SupabaseClient,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const db = client ?? supabase;
    const { data, error } = await db.rpc("delete_payment", { p_id: id });
    if (error) return err(error.message);
    return ok({ id: data as string });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to delete payment.");
  }
}
