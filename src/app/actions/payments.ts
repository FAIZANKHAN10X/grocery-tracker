"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPayment as createPaymentService } from "@/services/supabase/payments";
import type { CreatePaymentInput, Payment } from "@/types";
import type { ServiceResult } from "@/services/result";

export async function createPaymentAction(
  input: CreatePaymentInput,
): Promise<ServiceResult<Payment>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Not authenticated. Please sign in again." };
  }

  const result = await createPaymentService(input, supabase);

  if (result.ok) {
    revalidatePath(`/purchases/${input.purchaseId}`);
    revalidatePath("/payments");
    revalidatePath("/ledger");
    revalidatePath("/");
    revalidatePath("/reports");
  }

  return result;
}
