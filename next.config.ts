import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";
import { readFileSync } from "fs";

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as { version: string };

/**
 * One build id per deployed commit, used for the service-worker script URL and
 * its cache name. It is deliberately not the release version: two deploys of
 * the same release must still replace stale static caches. The release version
 * remains canonical in package.json and is what Settings displays.
 */
function resolveBuildId(): string {
  const configured = process.env.NEXT_PUBLIC_APP_BUILD_ID?.trim();
  if (configured) return configured;

  // A Vercel deployment is unique even when the commit is rebuilt.
  const deploymentId = process.env.VERCEL_DEPLOYMENT_ID?.trim();
  if (deploymentId) return deploymentId.slice(0, 32);

  const deploymentSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (deploymentSha) return deploymentSha.slice(0, 12);

  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return pkg.version;
  }
}

const buildId = resolveBuildId();

/**
 * Next.js config for Grocery Tracker (App Router).
 * Client-side data access via existing @/services + browser Supabase client.
 */
const nextConfig: NextConfig = {
  typedRoutes: true,
  generateBuildId: async () => buildId,
  env: {
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || pkg.version,
    NEXT_PUBLIC_APP_BUILD_ID: buildId,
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
