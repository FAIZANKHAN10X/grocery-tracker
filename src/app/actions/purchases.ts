"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPurchase as createPurchaseService } from "@/services/supabase/purchases";
import type { CreatePurchaseInput } from "@/types";
import type { ServiceResult } from "@/services/result";
import type { Purchase } from "@/types";

export async function createPurchaseAction(
  input: CreatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Not authenticated. Please sign in again." };
  }

  const result = await createPurchaseService(input, supabase);

  if (result.ok) {
    revalidatePath("/purchases");
    revalidatePath(`/purchases/${result.data.id}`);
    revalidatePath("/");
    revalidatePath("/ledger");
    revalidatePath("/reports");
    revalidatePath("/stores");
    revalidatePath("/payments");
  }

  return result;
}
