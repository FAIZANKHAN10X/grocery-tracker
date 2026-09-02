import { createClient } from "@/lib/supabase/server";
import { DashboardPage } from "@/screens/DashboardPage";
import { getDashboardData } from "@/services/supabase/ledger";

import type { DashboardData } from "@/types";

/** Home — server-rendered initial data, interactive range stays client. */
export default async function HomePage() {
  let initialData: DashboardData | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const result = await getDashboardData({ range: "month" }, 5, supabase);
      if (result.ok) initialData = result.data;
    }
  } catch {
    // Fall through to client-only render
  }
  if (initialData) return <DashboardPage initialData={initialData} initialRange="month" />;
  return <DashboardPage />;
}
