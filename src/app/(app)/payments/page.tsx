import { createClient } from "@/lib/supabase/server";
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
  let initialData: PaginatedPayments | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const result = await getPaymentsPage(
        { range: "month" },
        { page: 0, pageSize: PAYMENT_PAGE_SIZE },
        supabase,
      );
      if (result.ok) initialData = result.data;
    }
  } catch {
    // Fall through to client-only render
  }
  if (initialData) {
    return <PaymentsPage initialData={initialData} initialRange="month" />;
  }
  return <PaymentsPage />;
}
