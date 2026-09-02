"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createPayment as createPaymentService,
  deletePayment as deletePaymentService,
} from "@/services/supabase/payments";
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

export async function deletePaymentAction(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Not authenticated. Please sign in again." };
  }

  const result = await deletePaymentService(id, supabase);

  if (result.ok) {
    revalidatePath("/payments");
    revalidatePath("/ledger");
    revalidatePath("/");
    revalidatePath("/reports");
    // Purchase detail also affected; revalidate broadly for purchases
    revalidatePath("/purchases");
  }

  return result;
}
