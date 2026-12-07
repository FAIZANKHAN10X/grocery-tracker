"use server";

import { revalidatePath } from "next/cache";
import { requireAllowedUserForAction } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import {
  createPurchase as createPurchaseService,
  deletePurchase as deletePurchaseService,
  updatePurchase as updatePurchaseService,
} from "@/services/supabase/purchases";
import type { CreatePurchaseInput, UpdatePurchaseInput } from "@/types";
import type { ServiceResult } from "@/services/result";
import type { Purchase } from "@/types";

/** Revalidate a list of paths and record the cost (Phase 0 instrumentation). */
function revalidate(label: string, paths: string[]): void {
  const startedAt = perfNow();
  for (const path of paths) revalidatePath(path);
  logPerf(label, startedAt, { paths: paths.length });
}

export async function createPurchaseAction(
  input: CreatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  const actionStart = perfNow();
  const auth = await timed("action.create_purchase.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const result = await timed("action.create_purchase.service", () =>
    createPurchaseService(input, supabase),
  );

  if (result.ok) {
    revalidate("action.create_purchase.revalidate", [
      "/purchases",
      `/purchases/${result.data.id}`,
      "/",
      "/ledger",
      "/reports",
      "/stores",
      "/payments",
    ]);
  }

  logPerf("action.create_purchase.total", actionStart, {
    ok: result.ok,
  });
  return result;
}

export async function updatePurchaseAction(
  id: string,
  input: UpdatePurchaseInput,
): Promise<ServiceResult<Purchase>> {
  const actionStart = perfNow();
  const auth = await timed("action.update_purchase.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const result = await timed("action.update_purchase.service", () =>
    updatePurchaseService(id, input, supabase),
  );

  if (result.ok) {
    revalidate("action.update_purchase.revalidate", [
      `/purchases/${id}`,
      "/purchases",
      "/",
      "/ledger",
      "/reports",
      "/stores",
      "/payments",
    ]);
  }

  logPerf("action.update_purchase.total", actionStart, {
    ok: result.ok,
  });
  return result;
}

export async function deletePurchaseAction(
  id: string,
): Promise<ServiceResult<{ id: string }>> {
  const actionStart = perfNow();
  const auth = await timed("action.delete_purchase.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  const result = await timed("action.delete_purchase.service", () =>
    deletePurchaseService(id, supabase),
  );

  if (result.ok) {
    revalidate("action.delete_purchase.revalidate", [
      "/purchases",
      "/",
      "/ledger",
      "/reports",
      "/stores",
      "/payments",
    ]);
  }

  logPerf("action.delete_purchase.total", actionStart, {
    ok: result.ok,
  });
  return result;
}
