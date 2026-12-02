import { createClient } from "@/lib/supabase/server";
import { StoresPage } from "@/screens/StoresPage";
import { getStores } from "@/services";
import type { Store } from "@/types";
import type { Metadata } from "next";

/** Stores list — server-rendered with totals; search stays client-side. */
export const metadata: Metadata = {
  title: "Stores",
};

export default async function StoresRoute() {
  let initialData: Store[] | undefined;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const result = await getStores({}, supabase);
      if (result.ok) initialData = result.data;
    }
  } catch {
    // Fall through to client-only render
  }
  if (initialData) return <StoresPage initialData={initialData} />;
  return <StoresPage />;
}
