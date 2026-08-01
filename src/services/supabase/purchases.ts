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
  settlePurchase,
  sumItemPrices,
} from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import {
  mapPayment,
  mapPurchaseWithStore,
  settlementFields,
  type DbPayment,
  type DbPurchase,
} from "./mappers";

const PURCHASE_SELECT = `
  *,
  purchase_items (*),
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

  // Case-insensitive match
  const { data: existing, error: findErr } = await supabase
    .from("stores")
    .select("id, name")
    .ilike("name", newName);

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
        .ilike("name", newName);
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
  return next.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPurchases(
  filters: ListFilters = {},
): Promise<ServiceResult<PurchaseWithStore[]>> {
  try {
    const { data, error } = await supabase
      .from("purchases")
      .select(PURCHASE_SELECT)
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

    const settled = settlePurchase({
      id: "tmp",
      storeId: storeResult.data,
      date: input.date,
      items,
      totalAmount,
      amountPaid: paidResult.data,
      balanceRemaining: 0,
      status: "credit",
      notes: input.notes?.trim() || undefined,
      createdAt: new Date().toISOString(),
    });

    const settle = settlementFields(settled.totalAmount, settled.amountPaid);

    const { data: purchaseRow, error: pErr } = await supabase
      .from("purchases")
      .insert({
        store_id: storeResult.data ?? null,
        purchase_date: input.date,
        ...settle,
        notes: input.notes?.trim() || null,
      })
      .select("*")
      .single();

    if (pErr) return err(pErr.message);

    const purchaseId = purchaseRow.id as string;

    const itemRows = items.map((item) => ({
      purchase_id: purchaseId,
      name: item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.price,
    }));

    const { error: iErr } = await supabase
      .from("purchase_items")
      .insert(itemRows);
    if (iErr) {
      await supabase.from("purchases").delete().eq("id", purchaseId);
      return err(iErr.message);
    }

    if (settled.amountPaid > 0) {
      const { error: payErr } = await supabase.from("payments").insert({
        purchase_id: purchaseId,
        amount: settled.amountPaid,
        payment_date: input.date,
        note: "Initial payment",
      });
      if (payErr) {
        // Compensate: remove purchase (+ cascaded items) so create appears atomic.
        await supabase.from("purchases").delete().eq("id", purchaseId);
        return err(payErr.message);
      }
    }

    const full = await getPurchaseById(purchaseId);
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

    let items = existing.items;
    if (input.items) {
      const parsed = parseItems(input.items);
      if (!parsed.ok) return parsed;
      items = parsed.data;
    }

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

    const draft = settlePurchase({
      ...existing,
      storeId,
      date: input.date ?? existing.date,
      notes:
        input.notes === null
          ? undefined
          : input.notes !== undefined
            ? input.notes.trim() || undefined
            : existing.notes,
      items,
      amountPaid: existing.amountPaid,
    });

    let purchase = draft;
    if (purchase.amountPaid > purchase.totalAmount) {
      purchase = settlePurchase({
        ...purchase,
        amountPaid: purchase.totalAmount,
      });
    }

    const settle = settlementFields(purchase.totalAmount, purchase.amountPaid);

    const { error: uErr } = await supabase
      .from("purchases")
      .update({
        store_id: storeId ?? null,
        purchase_date: purchase.date,
        notes: purchase.notes ?? null,
        ...settle,
      })
      .eq("id", id);

    if (uErr) return err(uErr.message);

    if (input.items) {
      const { error: dErr } = await supabase
        .from("purchase_items")
        .delete()
        .eq("purchase_id", id);
      if (dErr) return err(dErr.message);

      const { error: iErr } = await supabase.from("purchase_items").insert(
        items.map((item) => ({
          purchase_id: id,
          name: item.name,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          total_price: item.price,
        })),
      );
      if (iErr) return err(iErr.message);
    }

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

/** Standalone item helpers (used by purchase flows; public for completeness). */

export async function createPurchaseItem(
  purchaseId: string,
  input: CreatePurchaseItemInput,
): Promise<ServiceResult<PurchaseItem>> {
  try {
    const parsed = parseItems([input]);
    if (!parsed.ok) return parsed;
    const item = parsed.data[0]!;

    const purchaseResult = await getPurchaseById(purchaseId);
    if (!purchaseResult.ok) return purchaseResult;
    if (!purchaseResult.data) return err("Purchase not found.");

    const { data, error } = await supabase
      .from("purchase_items")
      .insert({
        purchase_id: purchaseId,
        name: item.name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        total_price: item.price,
      })
      .select("*")
      .single();

    if (error) return err(error.message);

    const items = [
      ...purchaseResult.data.items,
      {
        id: data.id as string,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        price: item.price,
      },
    ];
    const totalAmount = sumItemPrices(items);
    const settle = settlementFields(
      totalAmount,
      purchaseResult.data.amountPaid,
    );
    await supabase.from("purchases").update(settle).eq("id", purchaseId);

    return ok({
      id: data.id as string,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      price: item.price,
    });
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

    const { data: existing, error: fErr } = await supabase
      .from("purchase_items")
      .select("*")
      .eq("id", itemId)
      .maybeSingle();
    if (fErr) return err(fErr.message);
    if (!existing) return err("Item not found.");

    const { data, error } = await supabase
      .from("purchase_items")
      .update({
        name: item.name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        total_price: item.price,
      })
      .eq("id", itemId)
      .select("*")
      .single();

    if (error) return err(error.message);

    const purchaseId = existing.purchase_id as string;
    const purchaseResult = await getPurchaseById(purchaseId);
    if (purchaseResult.ok && purchaseResult.data) {
      const items = purchaseResult.data.items.map((i) =>
        i.id === itemId
          ? {
              id: itemId,
              name: item.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              price: item.price,
            }
          : i,
      );
      const settle = settlementFields(
        sumItemPrices(items),
        purchaseResult.data.amountPaid,
      );
      await supabase.from("purchases").update(settle).eq("id", purchaseId);
    }

    return ok({
      id: data.id as string,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      price: item.price,
    });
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
    const { data: existing, error: fErr } = await supabase
      .from("purchase_items")
      .select("id, purchase_id")
      .eq("id", itemId)
      .maybeSingle();
    if (fErr) return err(fErr.message);
    if (!existing) return err("Item not found.");

    const purchaseId = existing.purchase_id as string;
    const { error } = await supabase
      .from("purchase_items")
      .delete()
      .eq("id", itemId);
    if (error) return err(error.message);

    const purchaseResult = await getPurchaseById(purchaseId);
    if (purchaseResult.ok && purchaseResult.data) {
      const settle = settlementFields(
        sumItemPrices(purchaseResult.data.items),
        purchaseResult.data.amountPaid,
      );
      await supabase.from("purchases").update(settle).eq("id", purchaseId);
    }

    return ok({ id: itemId });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Failed to delete purchase item.",
    );
  }
}
