import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { CreditLedgerPage } from "@/screens/CreditLedgerPage";
import { getLedgerOpenData, type LedgerOpenData } from "@/services";
import type { Metadata } from "next";

/** Credit ledger — bounded open rows + global balances server-rendered. */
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

  let initialData: LedgerOpenData | undefined;
  try {
    const result = await getLedgerOpenData(
      { range: "all" },
      {},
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
