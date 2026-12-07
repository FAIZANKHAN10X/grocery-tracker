import type { NextConfig } from "next";
import { readFileSync } from "fs";

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as { version: string };

/**
 * Next.js config for Grocery Tracker (App Router).
 * Client-side data access via existing @/services + browser Supabase client.
 */
const nextConfig: NextConfig = {
  typedRoutes: true,
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || pkg.version,
  },
  reactStrictMode: true,
  experimental: {
    // Keep a rendered route usable for a short window so repeat tab
    // navigation does not re-run the server component or flash its loading
    // skeleton. Mutations still call revalidatePath, which clears these
    // entries in the same client router cache.
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  async redirects() {
    return [
      {
        source: "/home",
        destination: "/",
        permanent: false,
      },
      {
        source: "/customers",
        destination: "/stores",
        permanent: false,
      },
      {
        source: "/customers/:path*",
        destination: "/stores",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
