import { requireAllowedUser } from "@/lib/supabase/server-auth";
import { logPerf, perfNow, timed } from "@/lib/perf";
import { StoresPage } from "@/screens/StoresPage";
import { getStores } from "@/services";
import type { Store } from "@/types";
import type { Metadata } from "next";

/** Stores list — server-rendered with totals; search stays client-side. */
export const metadata: Metadata = {
  title: "Stores",
};

export default async function StoresRoute() {
  const pageStart = perfNow();
  const { supabase } = await timed(
    "page.auth",
    () => requireAllowedUser(),
    { route: "/stores" },
  );

  let initialData: Store[] | undefined;
  try {
    const result = await getStores({}, supabase);
    if (result.ok) initialData = result.data;
  } catch {
    // Fall through to client-only render
  }
  logPerf("page.load", pageStart, { route: "/stores" });
  if (initialData) return <StoresPage initialData={initialData} />;
  return <StoresPage />;
}
