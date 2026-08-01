import { supabase } from "@/lib/supabase";
import { err, ok, type ServiceResult } from "./result";

export type ClaimUnownedResult = {
  stores: number;
  purchases: number;
  purchase_items: number;
  payments: number;
};

/** True if any domain rows still have null user_id (security definer RPC). */
export async function hasUnownedData(): Promise<ServiceResult<boolean>> {
  try {
    const { data, error } = await supabase.rpc("has_unowned_data");
    if (error) return err(error.message);
    return ok(Boolean(data));
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to check unowned data.");
  }
}

/** Assign all unowned rows to the authenticated user (security definer RPC). */
export async function claimUnownedData(): Promise<
  ServiceResult<ClaimUnownedResult>
> {
  try {
    const { data, error } = await supabase.rpc("claim_unowned_data");
    if (error) return err(error.message);
    const row = data as ClaimUnownedResult & { ok?: boolean };
    return ok({
      stores: Number(row.stores) || 0,
      purchases: Number(row.purchases) || 0,
      purchase_items: Number(row.purchase_items) || 0,
      payments: Number(row.payments) || 0,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed to claim data.");
  }
}
