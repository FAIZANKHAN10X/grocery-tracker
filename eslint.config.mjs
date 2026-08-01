import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

/**
 * Next.js recommended rules (core-web-vitals).
 * Avoids extra stylistic plugins beyond what Next ships.
 */
export default defineConfig([
  ...nextVitals,
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "supabase/**",
    "next-env.d.ts",
  ]),
]);
