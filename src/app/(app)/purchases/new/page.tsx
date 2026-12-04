import { AddPurchasePage } from "@/screens/AddPurchasePage";
import { requireAllowedUser } from "@/lib/supabase/server-auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add purchase",
};

export default async function AddPurchaseRoute() {
  await requireAllowedUser();
  return <AddPurchasePage />;
}
