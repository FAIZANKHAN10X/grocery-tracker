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
import { matchesDateRange } from "@/utils/dateRange";
import {
  normalizePurchaseItem,
  roundMoney,
  sumItemPrices,
} from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import {
  mapPayment,
  mapPurchaseWithStore,
  type DbPayment,
  type DbPurchase,
} from "./mappers";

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
): Promise<ServiceResult<string | undefined>> {
  if (input.storeId) {
    const { data, error } = await supabase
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
  const { data: existing, error: findErr } = await supabase
    .from("stores")
    .select("id, name")
    .ilike("name", pattern);

  if (findErr) return err(findErr.message);
  const match = (existing ?? []).find(
    (s) => s.name.trim().toLowerCase() === newName.toLowerCase(),
  );
  if (match) return ok(match.id as string);

  const { data: created, error: createErr } = await supabase
    .from("stores")
    .insert({ name: newName })
    .select("id")
    .single();

  if (createErr) {
    if (createErr.code === "23505") {
      // race: unique violation — re-fetch
      const { data: again } = await supabase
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

function applyPurchaseFilters(
  list: PurchaseWithStore[],
  filters: ListFilters,
): PurchaseWithStore[] {
  let next = list;
  if (filters.storeId) {
    next = next.filter((p) => p.storeId === filters.storeId);
  }
  if (filters.status && filters.status !== "all") {
    next = next.filter((p) => p.status === filters.status);
  }
  if (filters.range && filters.range !== "all") {
    next = next.filter((p) => matchesDateRange(p.date, filters.range));
  }
  if (filters.openOnly) {
    next = next.filter((p) => p.balanceRemaining > 0);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    next = next.filter(
      (p) =>
        purchaseLabel(p).toLowerCase().includes(q) ||
        p.items.some((i) => i.name.toLowerCase().includes(q)) ||
        p.storeName?.toLowerCase().includes(q) ||
        p.notes?.toLowerCase().includes(q),
    );
  }
  // Credit ledger sorts by urgency (largest balance first), not by date.
  return filters.openOnly
    ? next.sort((a, b) => b.balanceRemaining - a.balanceRemaining)
    : next.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPurchases(
  filters: ListFilters = {},
): Promise<ServiceResult<PurchaseWithStore[]>> {
  try {
    const { data, error } = await supabase
      .from("purchases")
      .select(PURCHASE_SELECT_LITE)
      .order("purchase_date", { ascending: false });

    if (error) return err(error.message);

    const list = (data as DbPurchase[]).map(mapPurchaseWithStore);
    return ok(applyPurchaseFilters(list, filters));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load purchases.");
  }
}

export async function getPurchaseById(
  id: string,
): Promise<ServiceResult<PurchaseWithStore | null>> {
  try {
    const { data, error } = await supabase
      .from("purchases")
      .select(PURCHASE_SELECT)
      .eq("id", id)
      .maybeSingle();

    if (error) return err(error.message);
    if (!data) return ok(null);
    return ok(mapPurchaseWithStore(data as DbPurchase));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load purchase.");
  }
}

export async function getPurchaseDetail(
  id: string,
): Promise<ServiceResult<PurchaseDetail | null>> {
  try {
    const purchaseResult = await getPurchaseById(id);
    if (!purchaseResult.ok) return purchaseResult;
    if (!purchaseResult.data) return ok(null);

    const { data: payRows, error: payErr } = await supabase
      .from("payments")
      .select("*")
      .eq("purchase_id", id)
      .order("payment_date", { ascending: true });

    if (payErr) return err(payErr.message);

    const payments = (payRows as DbPayment[])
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
): Promise<ServiceResult<Purchase>> {
  try {
    const itemsResult = parseItems(input.items);
    if (!itemsResult.ok) return itemsResult;
    const items = itemsResult.data;

    const totalAmount = sumItemPrices(items);
    if (!(totalAmount > 0)) {
      return err("Purchase total must be greater than zero.");
    }

    const storeResult = await ensureStoreId(input);
    if (!storeResult.ok) return storeResult;

    const paidResult = resolveAmountPaid(
      input.paymentMode,
      totalAmount,
      input.amountPaid,
    );
    if (!paidResult.ok) return paidResult;

    // Atomic: purchase + items + initial payment in one transaction.
    const { data: purchaseId, error: rpcErr } = await supabase.rpc(
      "create_purchase_with_items",
      {
        p_store_id: storeResult.data ?? null,
        p_purchase_date: input.date,
        p_items: toWire(items),
        p_initial_payment: paidResult.data,
        p_notes: input.notes?.trim() || null,
      },
    );

    if (rpcErr) return err(rpcErr.message);

    const full = await getPurchaseById(purchaseId as string);
    if (!full.ok) return full;
    if (!full.data) return err("Failed to reload purchase.");
    return ok(full.data);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to create purchase.");
  }
}

export async function updatePurchase(
  id: string,
  input: UpdatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  try {
    const existingResult = await getPurchaseById(id);
    if (!existingResult.ok) return existingResult;
    if (!existingResult.data) return err("Purchase not found.");
    const existing = existingResult.data;

    let storeId = existing.storeId;
    if (input.storeId === null) {
      storeId = undefined;
    } else if (input.storeId !== undefined) {
      const { data: store, error } = await supabase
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

      const { error: rpcErr } = await supabase.rpc("replace_purchase_items", {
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
    const { error: uErr } = await supabase
      .from("purchases")
      .update({
        store_id: storeId ?? null,
        ...(input.date !== undefined ? { purchase_date: input.date } : {}),
        notes,
      })
      .eq("id", id);

    if (uErr) return err(uErr.message);

    const full = await getPurchaseById(id);
    if (!full.ok) return full;
    if (!full.data) return err("Purchase not found.");
    return ok(full.data);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to update purchase.");
  }
}

export async function deletePurchase(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const { error } = await supabase.from("purchases").delete().eq("id", id);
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
