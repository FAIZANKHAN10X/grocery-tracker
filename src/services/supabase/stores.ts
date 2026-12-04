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
  // Prefer DB aggregation via RPC (single small result) — falls back to JS if RPC unavailable
  const { data: rpcData, error: rpcError } = await timed(
    "db.stores.totals_rpc",
    () => db.rpc("get_store_totals"),
  );
  if (!rpcError && Array.isArray(rpcData)) {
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

  const { data, error } = await timed("db.stores.totals_fallback", () =>
    db
      .from("purchases")
      .select("store_id, total_amount, amount_paid, balance_remaining"),
  );

  if (error) throw error;

  const map = new Map<
    string,
    {
      totalSpent: number;
      totalPaid: number;
      totalCredit: number;
      purchaseCount: number;
    }
  >();

  for (const row of data ?? []) {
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
    let query = db.from("stores").select("*").order("name", { ascending: true });
    const search = filters.search?.trim();
    if (search) {
      const escaped = search.replace(/[%_\\]/g, "\\$&");
      // PostgREST OR filter across name and notes (case-insensitive).
      query = query.or(`name.ilike.%${escaped}%,notes.ilike.%${escaped}%`);
    }

    const { data, error } = await timed("db.stores.list", () => query);

    if (error) return err(error.message);

    const totals = await loadStoreTotals(db);
    const list = (data as DbStore[]).map((row) =>
      mapStore(row, totals.get(row.id)),
    );

    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load stores.");
  }
}

export async function getStoreById(
  id: string,
): Promise<ServiceResult<Store | null>> {
  try {
    const { data, error } = await supabase
      .from("stores")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) return err(error.message);
    if (!data) return ok(null);

    const totals = await loadStoreTotals();
    return ok(mapStore(data as DbStore, totals.get(id)));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load store.");
  }
}

export async function getStoreDetail(
  id: string,
  filters: ListFilters = {},
): Promise<ServiceResult<StoreDetail | null>> {
  try {
    const storeResult = await getStoreById(id);
    if (!storeResult.ok) return storeResult;
    if (!storeResult.data) return ok(null);

    let purchaseQuery = supabase
      .from("purchases")
      .select("*, purchase_items(*)")
      .eq("store_id", id);

    if (filters.range && filters.range !== "all") {
      const bounds = getDateRangeBounds(filters.range);
      if (bounds) {
        purchaseQuery = purchaseQuery.gte("purchase_date", bounds.start).lte("purchase_date", bounds.end);
      }
    }
    purchaseQuery = purchaseQuery.order("purchase_date", { ascending: false });

    const { data: purchaseRows, error: pErr } = await purchaseQuery;

    if (pErr) return err(pErr.message);

    const purchases = (purchaseRows as DbPurchase[]).map((row) =>
      mapPurchase(row),
    );

    const purchaseIds = purchases.map((p) => p.id);
    let payments: StoreDetail["payments"] = [];

    if (purchaseIds.length > 0) {
      const { data: payRows, error: payErr } = await supabase
        .from("payments")
        .select("*")
        .in("purchase_id", purchaseIds)
        .order("payment_date", { ascending: false });

      if (payErr) return err(payErr.message);

      payments = (payRows as DbPayment[]).map((row) => {
        const payment = mapPayment(row);
        const purchase = purchases.find((p) => p.id === payment.purchaseId);
        return {
          ...payment,
          purchaseLabel: purchase
            ? purchaseLabel(purchase)
            : "Unknown purchase",
          storeName: storeResult.data!.name,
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
