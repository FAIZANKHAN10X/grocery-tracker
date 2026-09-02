"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { settlePurchases as settlePurchasesService, type SettlePurchasesResult } from "@/services/supabase/ledger";
import type { ServiceResult } from "@/services/result";

export async function settlePurchasesAction(
  purchaseIds: string[],
  date: string,
): Promise<ServiceResult<SettlePurchasesResult>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Not authenticated. Please sign in again." };
  }

  if (!purchaseIds.length) {
    return { ok: false, error: "Select at least one trip to clear." };
  }

  const result = await settlePurchasesService(purchaseIds, date, supabase);

  if (result.ok) {
    revalidatePath("/ledger");
    revalidatePath("/purchases");
    revalidatePath("/payments");
    revalidatePath("/");
    revalidatePath("/reports");
    // Revalidate each settled purchase detail
    for (const id of purchaseIds) {
      revalidatePath(`/purchases/${id}`);
    }
  }

  return result;
}
