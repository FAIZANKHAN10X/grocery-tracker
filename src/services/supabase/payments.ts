import type {
  CreatePaymentInput,
  ListFilters,
  Payment,
  PaymentWithDetails,
  UpdatePaymentInput,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { matchesDateRange } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import {
  mapPayment,
  mapPurchaseWithStore,
  settlementFields,
  type DbPayment,
  type DbPurchase,
} from "./mappers";

async function syncPurchasePaidFromPayments(
  purchaseId: string,
): Promise<ServiceResult<true>> {
  const { data: purchase, error: pErr } = await supabase
    .from("purchases")
    .select("id, total_amount")
    .eq("id", purchaseId)
    .maybeSingle();

  if (pErr) return err(pErr.message);
  if (!purchase) return err("Purchase not found.");

  const { data: payments, error: payErr } = await supabase
    .from("payments")
    .select("amount")
    .eq("purchase_id", purchaseId);

  if (payErr) return err(payErr.message);

  const totalPaid = roundMoney(
    (payments ?? []).reduce((s, p) => s + Number(p.amount), 0),
  );
  const totalAmount = Number(purchase.total_amount) || 0;
  const settle = settlementFields(totalAmount, totalPaid);

  const { error: uErr } = await supabase
    .from("purchases")
    .update(settle)
    .eq("id", purchaseId);

  if (uErr) return err(uErr.message);
  return ok(true);
}

export async function getPayments(
  filters: ListFilters = {},
): Promise<ServiceResult<PaymentWithDetails[]>> {
  try {
    const { data, error } = await supabase
      .from("payments")
      .select(
        `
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
          purchase_items ( id, name, quantity, unit_price, total_price, created_at, updated_at ),
          stores ( id, name )
        )
      `,
      )
      .order("payment_date", { ascending: false });

    if (error) return err(error.message);

    let list: PaymentWithDetails[] = (data ?? []).map((row) => {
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

    if (filters.storeId) {
      const { data: purchaseIds, error: pe } = await supabase
        .from("purchases")
        .select("id")
        .eq("store_id", filters.storeId);
      if (pe) return err(pe.message);
      const ids = new Set((purchaseIds ?? []).map((p) => p.id as string));
      list = list.filter((p) => ids.has(p.purchaseId));
    }

    if (filters.range && filters.range !== "all") {
      list = list.filter((p) => matchesDateRange(p.date, filters.range));
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.purchaseLabel.toLowerCase().includes(q) ||
          p.storeName?.toLowerCase().includes(q) ||
          p.note?.toLowerCase().includes(q),
      );
    }

    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load payments.");
  }
}

export async function createPayment(
  input: CreatePaymentInput,
): Promise<ServiceResult<Payment>> {
  try {
    const amount = roundMoney(input.amount);
    if (!(amount > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    const { data: purchase, error: pErr } = await supabase
      .from("purchases")
      .select("id, total_amount, amount_paid, balance_remaining")
      .eq("id", input.purchaseId)
      .maybeSingle();

    if (pErr) return err(pErr.message);
    if (!purchase) return err("Purchase not found.");

    const remaining = Number(purchase.balance_remaining) || 0;
    if (amount > remaining) {
      return err("Payment exceeds remaining balance.");
    }

    const { data: payRow, error: payErr } = await supabase
      .from("payments")
      .insert({
        purchase_id: input.purchaseId,
        amount,
        payment_date: input.date,
        note: input.note?.trim() || null,
      })
      .select("*")
      .single();

    if (payErr) return err(payErr.message);

    const sync = await syncPurchasePaidFromPayments(input.purchaseId);
    if (!sync.ok) return sync;

    return ok(mapPayment(payRow as DbPayment));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to record payment.");
  }
}

export async function updatePayment(
  id: string,
  input: UpdatePaymentInput,
): Promise<ServiceResult<Payment>> {
  try {
    const { data: existing, error: fErr } = await supabase
      .from("payments")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fErr) return err(fErr.message);
    if (!existing) return err("Payment not found.");

    const purchaseId = existing.purchase_id as string;

    const { data: purchase, error: pErr } = await supabase
      .from("purchases")
      .select("id, total_amount")
      .eq("id", purchaseId)
      .maybeSingle();

    if (pErr) return err(pErr.message);
    if (!purchase) return err("Purchase not found.");

    const nextAmount =
      input.amount !== undefined
        ? roundMoney(input.amount)
        : Number(existing.amount);

    if (!(nextAmount > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    const { data: others, error: oErr } = await supabase
      .from("payments")
      .select("amount")
      .eq("purchase_id", purchaseId)
      .neq("id", id);

    if (oErr) return err(oErr.message);

    const othersSum = (others ?? []).reduce(
      (s, p) => s + Number(p.amount),
      0,
    );
    if (roundMoney(othersSum + nextAmount) > Number(purchase.total_amount)) {
      return err("Payments cannot exceed the purchase total.");
    }

    const patch: Record<string, unknown> = {};
    if (input.amount !== undefined) patch.amount = nextAmount;
    if (input.date !== undefined) patch.payment_date = input.date;
    if (input.note !== undefined) {
      patch.note =
        input.note === null ? null : input.note.trim() || null;
    }

    const { data: updated, error: uErr } = await supabase
      .from("payments")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (uErr) return err(uErr.message);

    const sync = await syncPurchasePaidFromPayments(purchaseId);
    if (!sync.ok) return sync;

    return ok(mapPayment(updated as DbPayment));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to update payment.");
  }
}

export async function deletePayment(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  try {
    const { data: existing, error: fErr } = await supabase
      .from("payments")
      .select("id, purchase_id")
      .eq("id", id)
      .maybeSingle();

    if (fErr) return err(fErr.message);
    if (!existing) return err("Payment not found.");

    const purchaseId = existing.purchase_id as string;
    const { error } = await supabase.from("payments").delete().eq("id", id);
    if (error) return err(error.message);

    const sync = await syncPurchasePaidFromPayments(purchaseId);
    if (!sync.ok) return sync;

    return ok({ id });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to delete payment.");
  }
}
