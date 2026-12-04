import { PurchaseDetailPage } from "@/screens/PurchaseDetailPage";
import { requireAllowedUser } from "@/lib/supabase/server-auth";

export default async function PurchaseDetailRoute() {
  await requireAllowedUser();
  return <PurchaseDetailPage />;
}
