/**
 * Phase 0 performance instrumentation.
 *
 * Gated by `PERF_INSTRUMENTATION=1`. Never enable this on the public
 * production deployment: it writes timing lines to server logs and adds a
 * `Server-Timing` response header.
 *
 * It records route labels, query labels and durations only. It must never
 * receive or log cookies, tokens, user ids, emails, search text or any other
 * request/row data.
 */

export const PERF_ENABLED_ENV = "PERF_INSTRUMENTATION";

export function perfEnabled(): boolean {
  return process.env[PERF_ENABLED_ENV] === "1";
}

export function perfNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function round(ms: number): number {
  return Math.round(ms * 10) / 10;
}

/**
 * Emit one machine-readable line. Labels are static call-site strings and
 * `detail` values are route/query names only — never user data.
 */
export function logPerf(
  label: string,
  startedAt: number,
  detail?: Record<string, string | number | boolean>,
): void {
  if (!perfEnabled()) return;

  const duration = round(perfNow() - startedAt);
  const extra = detail
    ? " " +
      Object.entries(detail)
        .map(([key, value]) => `${key}=${String(value).replace(/\s+/g, "_")}`)
        .join(" ")
    : "";

  console.log(`[gt-perf] ${label} dur=${duration}ms${extra}`);
}

/**
 * Time an async operation (service call, PostgREST builder, auth round-trip).
 * When instrumentation is off this is a direct pass-through: no wrapping,
 * no extra promise tick beyond the `async` boundary.
 */
export async function timed<T>(
  label: string,
  work: () => PromiseLike<T>,
  detail?: Record<string, string | number | boolean>,
): Promise<T> {
  if (!perfEnabled()) return work();

  const startedAt = perfNow();
  try {
    return await work();
  } finally {
    logPerf(label, startedAt, detail);
  }
}

/** Format one Server-Timing metric. Names are sanitised for header safety. */
export function serverTiming(name: string, durationMs: number): string {
  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, "-");
  return `${safeName};dur=${round(durationMs)}`;
}
