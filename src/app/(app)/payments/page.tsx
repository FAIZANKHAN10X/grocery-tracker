import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { PaymentsPage } from "@/screens/PaymentsPage";
import {
  getPaymentsPage,
  PAYMENT_PAGE_SIZE,
  type PaginatedPayments,
} from "@/services";
import type { Metadata } from "next";

/** Payments list — server-rendered first page; filters stay client-side. */
export const metadata: Metadata = {
  title: "Payments",
};

export default async function PaymentsRoute() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/payments" },
  );

  let initialData: PaginatedPayments | undefined;
  try {
    const result = await getPaymentsPage(
      { range: "month" },
      { page: 0, pageSize: PAYMENT_PAGE_SIZE },
      supabase,
    );
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/payments" });
  if (initialData) {
    return <PaymentsPage initialData={initialData} initialRange="month" />;
  }
  return <PaymentsPage />;
}
