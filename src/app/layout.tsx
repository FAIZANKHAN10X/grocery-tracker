import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/contexts/ThemeProvider";
import { PerfProbe } from "@/components/perf/PerfProbe";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { ThemeScript } from "@/components/theme/ThemeScript";
import "@/index.css";

const uiFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "Grocery Tracker",
  title: {
    default: "Grocery Tracker",
    template: "%s · Grocery Tracker",
  },
  description: "Track grocery purchases, credit, and payments.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Grocery Tracker",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#195a41" },
    { media: "(prefers-color-scheme: dark)", color: "#0c100e" },
  ],
};

/**
 * Root layout: providers only. App chrome lives under (app)/layout.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={uiFont.variable}>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh bg-surface-muted font-sans text-ink antialiased">
        <ThemeProvider>
          {children}
          {process.env.NEXT_PUBLIC_PERF_INSTRUMENTATION === "1" ? (
            <PerfProbe />
          ) : null}
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
