import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppLayout } from "@/layouts/AppLayout";
import "@/index.css";

export const metadata: Metadata = {
  title: "Grocery Tracker",
  description: "Grocery Tracker — track purchases, credit, and payments.",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

/**
 * Root layout: HTML shell + shared app chrome (TopBar / BottomNav).
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppLayout>{children}</AppLayout>
      </body>
    </html>
  );
}
