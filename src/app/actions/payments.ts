"use server";

import { revalidatePath } from "next/cache";
import { requireAllowedUserForAction } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import {
  createPayment as createPaymentService,
  deletePayment as deletePaymentService,
} from "@/services/supabase/payments";
import type { CreatePaymentInput, Payment } from "@/types";
import type { ServiceResult } from "@/services/result";

/** Revalidate a list of paths and record the cost (Phase 0 instrumentation). */
function revalidate(label: string, paths: string[]): void {
  const startedAt = perfNow();
  for (const path of paths) revalidatePath(path);
  logPerf(label, startedAt, { paths: paths.length });
}

export async function createPaymentAction(
  input: CreatePaymentInput,
): Promise<ServiceResult<Payment>> {
  const actionStart = perfNow();
  const auth = await timed("action.create_payment.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const result = await timed("action.create_payment.service", () =>
    createPaymentService(input, supabase),
  );

  if (result.ok) {
    revalidate("action.create_payment.revalidate", [
      `/purchases/${input.purchaseId}`,
      "/payments",
      "/ledger",
      "/",
      "/reports",
    ]);
  }

  logPerf("action.create_payment.total", actionStart, { ok: result.ok });
  return result;
}

export async function deletePaymentAction(
  id: string,
  purchaseId?: string,
): Promise<ServiceResult<{ id: string }>> {
  const actionStart = perfNow();
  const auth = await timed("action.delete_payment.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const result = await timed("action.delete_payment.service", () =>
    deletePaymentService(id, supabase),
  );

  if (result.ok) {
    revalidate("action.delete_payment.revalidate", [
      "/payments",
      "/ledger",
      "/",
      "/reports",
      "/purchases",
      // The detail route is rendered from the payment's purchase totals.
      ...(purchaseId ? [`/purchases/${purchaseId}`] : []),
    ]);
  }

  logPerf("action.delete_payment.total", actionStart, { ok: result.ok });
  return result;
}
