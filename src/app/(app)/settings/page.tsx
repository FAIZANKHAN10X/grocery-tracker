import { SettingsPage } from "@/screens/SettingsPage";
import { requireAllowedUser } from "@/lib/supabase/server-auth";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsRoute() {
  await requireAllowedUser();
  return <SettingsPage />;
}
