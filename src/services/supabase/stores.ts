import type {
  CreateStoreInput,
  ListFilters,
  Store,
  StoreDetail,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { timed } from "@/lib/perf";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import type { SupabaseClient } from "@supabase/supabase-js";
import { err, ok, type ServiceResult } from "../result";
import {
  mapPayment,
  mapPurchase,
  mapStore,
  type DbPayment,
  type DbPurchase,
  type DbStore,
} from "./mappers";
import { chunkIds, fetchAllPages } from "./paginate";

async function loadStoreTotals(
  client?: SupabaseClient,
): Promise<
  Map<
    string,
    {
      totalSpent: number;
      totalPaid: number;
      totalCredit: number;
      purchaseCount: number;
    }
  >
> {
  const db = client ?? supabase;
  // Prefer DB aggregation via RPC (one row per store) — falls back to a
  // paginated purchases scan if the RPC is unavailable or incomplete.
  const {
    data: rpcData,
    error: rpcError,
    count: rpcCount,
  } = await timed("db.stores.totals_rpc", () =>
    db.rpc("get_store_totals", undefined, { count: "exact" }),
  );

  // A set-returning RPC is also subject to PostgREST's row cap. Trust the
  // result only when the exact count proves nothing was cut off. If the server
  // does not return a count, fall through to the paginated fallback rather
  // than risk silently zeroing stores that were truncated.
  if (
    !rpcError &&
    Array.isArray(rpcData) &&
    typeof rpcCount === "number" &&
    rpcData.length >= rpcCount
  ) {
    const map = new Map<
      string,
      {
        totalSpent: number;
        totalPaid: number;
        totalCredit: number;
        purchaseCount: number;
      }
    >();
    for (const row of rpcData as {
      store_id: string;
      total_spent: number | string;
      total_paid: number | string;
      total_credit: number | string;
      purchase_count: number | string;
    }[]) {
      map.set(row.store_id as string, {
        totalSpent: roundMoney(Number(row.total_spent) || 0),
        totalPaid: roundMoney(Number(row.total_paid) || 0),
        totalCredit: roundMoney(Number(row.total_credit) || 0),
        purchaseCount: Number(row.purchase_count) || 0,
      });
    }
    return map;
  }

  const fallback = await timed("db.stores.totals_fallback", () =>
    fetchAllPages<{
      store_id: string | null;
      total_amount: number | string;
      amount_paid: number | string;
      balance_remaining: number | string;
    }>((from, to) =>
      db
        .from("purchases")
        .select("store_id, total_amount, amount_paid, balance_remaining", {
          count: "exact",
        })
        .order("id", { ascending: true })
        .range(from, to),
    ),
  );

  if (fallback.error) throw fallback.error;

  const map = new Map<
    string,
    {
      totalSpent: number;
      totalPaid: number;
      totalCredit: number;
      purchaseCount: number;
    }
  >();

  for (const row of fallback.data) {
    const storeId = row.store_id as string | null;
    if (!storeId) continue;
    const cur = map.get(storeId) ?? {
      totalSpent: 0,
      totalPaid: 0,
      totalCredit: 0,
      purchaseCount: 0,
    };
    cur.totalSpent += Number(row.total_amount) || 0;
    cur.totalPaid += Number(row.amount_paid) || 0;
    cur.totalCredit += Number(row.balance_remaining) || 0;
    cur.purchaseCount += 1;
    map.set(storeId, cur);
  }

  for (const [id, v] of map) {
    map.set(id, {
      totalSpent: roundMoney(v.totalSpent),
      totalPaid: roundMoney(v.totalPaid),
      totalCredit: roundMoney(v.totalCredit),
      purchaseCount: v.purchaseCount,
    });
  }

  return map;
}

export async function getStores(
  filters: ListFilters = {},
  client?: SupabaseClient,
): Promise<ServiceResult<Store[]>> {
  const db = client ?? supabase;
  try {
    const search = filters.search?.trim();

    const [listResult, totals] = await Promise.all([
      timed("db.stores.list", () =>
        fetchAllPages<DbStore>((from, to) => {
          let query = db
            .from("stores")
            .select("*", { count: "exact" })
            .order("name", { ascending: true })
            .order("id", { ascending: true });
          if (search) {
            const escaped = search.replace(/[%_\\]/g, "\\$&");
            // PostgREST OR filter across name and notes (case-insensitive).
            query = query.or(
              `name.ilike.%${escaped}%,notes.ilike.%${escaped}%`,
            );
          }
          return query.range(from, to);
        }),
      ),
      loadStoreTotals(db),
    ]);

    if (listResult.error) return err(listResult.error.message);

    const list = listResult.data.map((row) =>
      mapStore(row, totals.get(row.id)),
    );

    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load stores.");
  }
}

export async function getStoreById(
  id: string,
  client?: SupabaseClient,
): Promise<ServiceResult<Store | null>> {
  const db = client ?? supabase;
  try {
    const [rowResult, totals] = await Promise.all([
      timed("db.stores.by_id", () =>
        db.from("stores").select("*").eq("id", id).maybeSingle(),
      ),
      loadStoreTotals(db),
    ]);

    if (rowResult.error) return err(rowResult.error.message);
    if (!rowResult.data) return ok(null);

    return ok(mapStore(rowResult.data as DbStore, totals.get(id)));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load store.");
  }
}

export async function getStoreDetail(
  id: string,
  filters: ListFilters = {},
  client?: SupabaseClient,
): Promise<ServiceResult<StoreDetail | null>> {
  const db = client ?? supabase;
  try {
    const bounds =
      filters.range && filters.range !== "all"
        ? getDateRangeBounds(filters.range)
        : null;

    // Store header and its purchases are independent; run them together.
    const [storeResult, purchaseResult] = await Promise.all([
      getStoreById(id, db),
      timed("db.store_detail.purchases", () =>
        fetchAllPages<DbPurchase>((from, to) => {
          let query = db
            .from("purchases")
            .select("*, purchase_items(*)", { count: "exact" })
            .eq("store_id", id);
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
      ),
    ]);
    if (!storeResult.ok) return storeResult;
    if (!storeResult.data) return ok(null);
    const store = storeResult.data;

    if (purchaseResult.error) return err(purchaseResult.error.message);

    const purchases = purchaseResult.data.map((row) => mapPurchase(row));

    const purchaseIds = purchases.map((p) => p.id);
    let payments: StoreDetail["payments"] = [];

    if (purchaseIds.length > 0) {
      // Chunk ids to keep `in(...)` URLs small, and page each chunk so a
      // PostgREST row cap cannot drop payments.
      const payRows: DbPayment[] = [];
      for (const chunk of chunkIds(purchaseIds)) {
        const result = await timed("db.store_detail.payments", () =>
          fetchAllPages<DbPayment>((from, to) =>
            db
              .from("payments")
              .select("*", { count: "exact" })
              .in("purchase_id", chunk)
              .order("payment_date", { ascending: false })
              .order("created_at", { ascending: false })
              .order("id", { ascending: true })
              .range(from, to),
          ),
        );
        if (result.error) return err(result.error.message);
        payRows.push(...result.data);
      }

      payments = payRows.map((row) => {
        const payment = mapPayment(row);
        const purchase = purchases.find((p) => p.id === payment.purchaseId);
        return {
          ...payment,
          purchaseLabel: purchase
            ? purchaseLabel(purchase)
            : "Unknown purchase",
          storeName: store.name,
        };
      });
    }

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
      store: storeResult.data,
      purchases,
      payments,
      summary: { totalSpent, totalPaid, balanceDue },
    });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to load store detail.",
    );
  }
}

export async function createStore(
  input: CreateStoreInput,
): Promise<ServiceResult<Store>> {
  try {
    const name = input.name.trim();
    if (!name) return err("Store name is required.");

    const { data, error } = await supabase
      .from("stores")
      .insert({
        name,
        notes: input.notes?.trim() || null,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return err("A store with this name already exists.");
      }
      return err(error.message);
    }

    return ok(mapStore(data as DbStore));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to create store.");
  }
}

export async function updateStore(
  id: string,
  input: { name?: string; notes?: string | null },
): Promise<ServiceResult<Store>> {
  try {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) return err("Store name is required.");
      patch.name = name;
    }
    if (input.notes !== undefined) {
      patch.notes = input.notes?.trim() || null;
    }

    const { data, error } = await supabase
      .from("stores")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return err("A store with this name already exists.");
      }
      return err(error.message);
    }
    if (!data) return err("Store not found.");

    const totals = await loadStoreTotals();
    return ok(mapStore(data as DbStore, totals.get(id)));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to update store.");
  }
}

export async function deleteStore(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("stores").delete().eq("id", id);
    if (error) return err(error.message);
    return ok({ id });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to delete store.");
  }
}
