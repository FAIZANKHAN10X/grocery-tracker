import type {
  CreatePaymentInput,
  ListFilters,
  Payment,
  PaymentWithDetails,
  UpdatePaymentInput,
} from "@/types";
import { supabase } from "@/lib/supabase";
import { getDateRangeBounds } from "@/utils/dateRange";
import { roundMoney } from "@/utils/money";
import { purchaseLabel } from "@/utils/purchase";
import { err, ok, type ServiceResult } from "../result";
import {
  mapPayment,
  mapPurchaseWithStore,
  type DbPayment,
  type DbPurchase,
} from "./mappers";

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

function applyPaymentClientSearch(list: PaymentWithDetails[], search?: string): PaymentWithDetails[] {
  const q = search?.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (p) =>
      p.purchaseLabel.toLowerCase().includes(q) ||
      p.storeName?.toLowerCase().includes(q) ||
      p.note?.toLowerCase().includes(q),
  );
}

export async function getPayments(
  filters: ListFilters = {},
): Promise<ServiceResult<PaymentWithDetails[]>> {
  try {
    const useInner = Boolean(filters.storeId);
    const select = useInner ? PAYMENT_SELECT_WITH_PURCHASE_INNER : PAYMENT_SELECT_WITH_PURCHASE;
    let query = supabase.from("payments").select(select);

    if (filters.storeId) {
      query = query.eq("purchases.store_id", filters.storeId);
    }
    if (filters.range && filters.range !== "all") {
      const bounds = getDateRangeBounds(filters.range);
      if (bounds) query = query.gte("payment_date", bounds.start).lte("payment_date", bounds.end);
    }
    query = query.order("payment_date", { ascending: false }).order("created_at", { ascending: false });

    const { data, error } = await query;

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

    list = applyPaymentClientSearch(list, filters.search);

    return ok(list);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to load payments.");
  }
}

export async function getPaymentsPage(
  filters: ListFilters = {},
  pagination: { page?: number; pageSize?: number } = {},
): Promise<ServiceResult<PaginatedPayments>> {
  try {
    const page = Math.max(0, pagination.page ?? 0);
    const pageSize = pagination.pageSize ?? PAYMENT_PAGE_SIZE;
    const from = page * pageSize;
    const to = from + pageSize - 1;

    const useInner = Boolean(filters.storeId);
    const select = useInner ? PAYMENT_SELECT_WITH_PURCHASE_INNER : PAYMENT_SELECT_WITH_PURCHASE;
    let query = supabase.from("payments").select(select, { count: "exact" });

    if (filters.storeId) {
      query = query.eq("purchases.store_id", filters.storeId);
    }
    if (filters.range && filters.range !== "all") {
      const bounds = getDateRangeBounds(filters.range);
      if (bounds) query = query.gte("payment_date", bounds.start).lte("payment_date", bounds.end);
    }
    query = query.order("payment_date", { ascending: false }).order("created_at", { ascending: false }).range(from, to);

    const { data, error, count } = await query;
    if (error) return err(error.message);

    let items: PaymentWithDetails[] = (data ?? []).map((row) => {
      const payment = mapPayment(row as DbPayment);
      const purchaseRow = row.purchases as DbPurchase | null;
      const purchase = purchaseRow ? mapPurchaseWithStore(purchaseRow) : null;
      return {
        ...payment,
        purchaseLabel: purchase ? purchaseLabel(purchase) : "Unknown purchase",
        storeName: purchase?.storeName,
      };
    });
    items = applyPaymentClientSearch(items, filters.search);

    const hasMore = count != null ? from + pageSize < count : (data as unknown[]).length === pageSize;
    return ok({ items, count: count ?? null, hasMore, page, pageSize });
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
