import { AddPurchasePage } from "@/screens/AddPurchasePage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Add purchase",
};

export default function AddPurchaseRoute() {
  return <AddPurchasePage />;
}
