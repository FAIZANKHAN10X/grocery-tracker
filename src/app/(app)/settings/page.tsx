import { SettingsPage } from "@/screens/SettingsPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsRoute() {
  return <SettingsPage />;
}
