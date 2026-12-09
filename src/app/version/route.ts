import { NextResponse } from "next/server";

/**
 * Public build identity for installed-app update checks.
 *
 * A long-lived page cannot detect a new deployment by re-checking its own
 * static service-worker URL: the script bytes do not change, only the build
 * id in the registration query does. This tiny data-free endpoint lets the
 * page compare the deployed build with the one it is running.
 *
 * No cookies, user data, release version or secrets.
 */
const BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID || "development";

// Prerender at build time: the build id is constant for this deployment.
export const dynamic = "force-static";

export function GET() {
  return NextResponse.json(
    { buildId: BUILD_ID },
    { headers: { "Cache-Control": "no-store" } },
  );
}
