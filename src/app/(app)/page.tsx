import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { DashboardPage } from "@/screens/DashboardPage";
import { getDashboardData } from "@/services/supabase/ledger";

import type { DashboardData } from "@/types";

/** Home — server-rendered initial data, interactive range stays client. */
export default async function HomePage() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/" },
  );

  let initialData: DashboardData | undefined;
  try {
    const result = await getDashboardData({ range: "month" }, 5, supabase);
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/" });
  if (initialData) return <DashboardPage initialData={initialData} initialRange="month" />;
  return <DashboardPage />;
}
