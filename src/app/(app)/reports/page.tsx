import { createClient } from "@/lib/supabase/server";
import { ReportsPage } from "@/screens/ReportsPage";
import { getReportData } from "@/services/supabase/ledger";
import type { ReportData } from "@/types";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reports",
};

export default async function ReportsRoute() {
  let initialData: ReportData | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const result = await getReportData({ range: "month" }, supabase);
      if (result.ok) initialData = result.data;
    }
  } catch {
    // Fall through to client-only render
  }
  if (initialData) return <ReportsPage initialData={initialData} initialRange="month" />;
  return <ReportsPage />;
}
