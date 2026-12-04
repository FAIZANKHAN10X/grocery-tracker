import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { PurchasesPage } from "@/screens/PurchasesPage";
import {
  getPurchasesPage,
  PURCHASE_PAGE_SIZE,
  type PaginatedPurchases,
} from "@/services";
import type { Metadata } from "next";

/** Purchases list — server-rendered first page; filters stay client-side. */
export const metadata: Metadata = {
  title: "Purchases",
};

export default async function PurchasesRoute() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/purchases" },
  );

  let initialData: PaginatedPurchases | undefined;
  try {
    const result = await getPurchasesPage(
      { range: "month", status: "all" },
      { page: 0, pageSize: PURCHASE_PAGE_SIZE },
      supabase,
    );
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/purchases" });
  if (initialData) {
    return (
      <PurchasesPage
        initialData={initialData}
        initialRange="month"
        initialStatus="all"
      />
    );
  }
  return <PurchasesPage />;
}
