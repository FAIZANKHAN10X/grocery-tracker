import type { NextConfig } from "next";

/**
 * Next.js config for Grocery Tracker (App Router).
 * Client-side data access via existing @/services + browser Supabase client.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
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
