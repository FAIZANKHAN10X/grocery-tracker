import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { CreditLedgerPage } from "@/screens/CreditLedgerPage";
import { getPurchases } from "@/services";
import type { PurchaseWithStore } from "@/types";
import type { Metadata } from "next";

/** Credit ledger — open balances server-rendered on first load. */
export const metadata: Metadata = {
  title: "Credit ledger",
};

export default async function LedgerRoute() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/ledger" },
  );

  let initialData: PurchaseWithStore[] | undefined;
  try {
    const result = await getPurchases(
      { range: "all", openOnly: true },
      supabase,
    );
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/ledger" });
  if (initialData) {
    return <CreditLedgerPage initialData={initialData} initialRange="all" />;
  }
  return <CreditLedgerPage />;
}
