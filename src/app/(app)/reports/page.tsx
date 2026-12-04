import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { ReportsPage } from "@/screens/ReportsPage";
import { getReportData } from "@/services/supabase/ledger";
import type { ReportData } from "@/types";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reports",
};

export default async function ReportsRoute() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/reports" },
  );

  let initialData: ReportData | undefined;
  try {
    const result = await getReportData({ range: "month" }, supabase);
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/reports" });
  if (initialData) return <ReportsPage initialData={initialData} initialRange="month" />;
  return <ReportsPage />;
}
