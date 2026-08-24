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
  type DbPayment,
  type DbPurchase,
} from "./mappers";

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
          purchase_items ( id, name ),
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

    // Atomic insert + settlement resync (row-locked server-side).
    const { data, error } = await supabase
      .rpc("record_payment", {
        p_purchase_id: input.purchaseId,
        p_amount: amount,
        p_payment_date: input.date,
        p_note: input.note?.trim() || null,
      })
      .single();

    if (error) return err(error.message);

    return ok(mapPayment(data as DbPayment));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to record payment.");
  }
}

export async function updatePayment(
  id: string,
  input: UpdatePaymentInput,
): Promise<ServiceResult<Payment>> {
  try {
    // Null params mean "leave unchanged"; note clearing is explicit.
    const nextAmount =
      input.amount !== undefined ? roundMoney(input.amount) : null;
    if (input.amount !== undefined && !(nextAmount! > 0)) {
      return err("Payment amount must be greater than zero.");
    }

    const { data, error } = await supabase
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
): Promise<ServiceResult<{ id: string }>> {
  try {
    const { data, error } = await supabase.rpc("delete_payment", { p_id: id });
    if (error) return err(error.message);
    return ok({ id: data as string });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to delete payment.");
  }
}
