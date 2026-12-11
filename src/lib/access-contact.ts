/**
 * Access-request contact configuration.
 *
 * Self-hosted deployments can expose a single "request access" destination on
 * the blocked page without editing code. Only safe, navigable protocols are
 * accepted so a misconfigured value can never become a `javascript:` or
 * `data:` link.
 */
const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function resolveAccessContactUrl(
  raw: string | undefined | null,
): string | null {
  const value = raw?.trim();
  if (!value) return null;

  try {
    const url = new URL(value);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) return null;
    if (url.protocol !== "mailto:" && !url.hostname) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function accessContactLabel(url: string): string {
  return url.startsWith("mailto:") ? "Email for access" : "Request access";
}
