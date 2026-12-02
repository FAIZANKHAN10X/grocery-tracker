import { createClient } from "@/lib/supabase/server";
import { CreditLedgerPage } from "@/screens/CreditLedgerPage";
import { getPurchases } from "@/services";
import type { PurchaseWithStore } from "@/types";
import type { Metadata } from "next";

/** Credit ledger — open balances server-rendered on first load. */
export const metadata: Metadata = {
  title: "Credit ledger",
};

export default async function LedgerRoute() {
  let initialData: PurchaseWithStore[] | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const result = await getPurchases(
        { range: "all", openOnly: true },
        supabase,
      );
      if (result.ok) initialData = result.data;
    }
  } catch {
    // Fall through to client-only render
  }
  if (initialData) {
    return <CreditLedgerPage initialData={initialData} initialRange="all" />;
  }
  return <CreditLedgerPage />;
}
