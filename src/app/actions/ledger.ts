"use server";

import { revalidatePath } from "next/cache";
import { requireAllowedUserForAction } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import {
  settlePurchases as settlePurchasesService,
  type SettlePurchasesResult,
} from "@/services/supabase/ledger";
import type { ServiceResult } from "@/services/result";

/** Revalidate a list of paths and record the cost (Phase 0 instrumentation). */
function revalidate(label: string, paths: string[]): void {
  const startedAt = perfNow();
  for (const path of paths) revalidatePath(path);
  logPerf(label, startedAt, { paths: paths.length });
}

export async function settlePurchasesAction(
  purchaseIds: string[],
  date: string,
): Promise<ServiceResult<SettlePurchasesResult>> {
  const actionStart = perfNow();
  const auth = await timed("action.settle.auth", () =>
    requireAllowedUserForAction(),
  );
  if (!auth.ok) return { ok: false, error: auth.error };
  const { supabase } = auth;

  if (!purchaseIds.length) {
    return { ok: false, error: "Select at least one trip to clear." };
  }

  const result = await timed("action.settle.service", () =>
    settlePurchasesService(purchaseIds, date, supabase),
  );

  if (result.ok) {
    revalidate("action.settle.revalidate", [
      "/ledger",
      "/purchases",
      "/payments",
      "/",
      "/reports",
      ...purchaseIds.map((id) => `/purchases/${id}`),
    ]);
  }

  logPerf("action.settle.total", actionStart, {
    ok: result.ok,
    ids: purchaseIds.length,
  });
  return result;
}
