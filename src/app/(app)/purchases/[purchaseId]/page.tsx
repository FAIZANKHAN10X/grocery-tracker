import { PurchaseDetailPage } from "@/screens/PurchaseDetailPage";
import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { getPurchaseDetail } from "@/services";
import type { PurchaseDetail } from "@/types";

/**
 * Purchase detail — server-seeded after authorisation so the client does not
 * run a purchase → payments waterfall on first paint.
 */
export default async function PurchaseDetailRoute({
  params,
}: {
  params: Promise<{ purchaseId: string }>;
}) {
  const pageStart = perfNow();
  const { purchaseId } = await params;
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/purchases/[purchaseId]" },
  );

  let initialData: PurchaseDetail | undefined;
  try {
    const result = await getPurchaseDetail(purchaseId, supabase);
    if (result.ok && result.data) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/purchases/[purchaseId]" });
  return <PurchaseDetailPage initialData={initialData} />;
}
