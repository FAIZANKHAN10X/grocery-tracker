import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Static contracts for the PWA surface.
 *
 * These do not replace an installed-device test. They do prevent the quiet
 * regressions that are invisible until a deploy: a stale manifest, a cache
 * that pins the release version, or a service worker that starts caching
 * financial responses.
 */

const publicDir = fileURLToPath(new URL("../../public/", import.meta.url));
const read = (name: string) => readFileSync(`${publicDir}${name}`);
const readText = (name: string) => read(name).toString("utf8");

const manifest = JSON.parse(readText("manifest.webmanifest")) as {
  name: string;
  short_name: string;
  id: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  lang: string;
  dir: string;
  theme_color: string;
  background_color: string;
  version?: string;
  shortcuts: { url: string; icons?: { src: string }[] }[];
  icons: { src: string; sizes: string; purpose?: string }[];
};

const sw = readText("sw.js");

function pngSize(path: string): { width: number; height: number } {
  const file = readFileSync(path);
  expect(file.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { width: file.readUInt32BE(16), height: file.readUInt32BE(20) };
}

describe("web app manifest", () => {
  it("declares the installable identity", () => {
    expect(manifest.name).toBe("Grocery Tracker");
    expect(manifest.short_name).toBe("Groceries");
    expect(manifest.id).toBe("/");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("portrait-primary");
    expect(manifest.lang).toBe("en");
    expect(manifest.dir).toBe("ltr");
  });

  it("keeps the release version out of the manifest", () => {
    // package.json is the canonical release version; a manifest copy only
    // drifts. Build freshness comes from the service-worker build id.
    expect(manifest.version).toBeUndefined();
  });

  it("declares theme colours shared with the document metadata", () => {
    expect(manifest.theme_color).toBe("#0f4fb5");
    expect(manifest.background_color).toBe("#f2f2f7");
  });

  it("ships real icons at the declared sizes", () => {
    for (const icon of manifest.icons) {
      const path = `${publicDir}${icon.src.replace(/^\//, "")}`;
      expect(existsSync(path), icon.src).toBe(true);
      const [width, height] = icon.sizes.split("x").map(Number);
      expect(pngSize(path)).toEqual({ width, height });
    }

    expect(
      manifest.icons.some(
        (icon) => icon.sizes === "192x192" && icon.purpose === "any",
      ),
    ).toBe(true);
    expect(
      manifest.icons.some(
        (icon) => icon.sizes === "512x512" && icon.purpose === "any",
      ),
    ).toBe(true);
    expect(
      manifest.icons.some(
        (icon) => icon.sizes === "192x192" && icon.purpose === "maskable",
      ),
    ).toBe(true);
    expect(
      manifest.icons.some(
        (icon) => icon.sizes === "512x512" && icon.purpose === "maskable",
      ),
    ).toBe(true);
  });

  it("ships a 180px Apple touch icon", () => {
    const path = `${publicDir}icons/apple-touch-icon.png`;
    expect(existsSync(path)).toBe(true);
    expect(pngSize(path)).toEqual({ width: 180, height: 180 });
  });

  it("keeps the existing shortcuts installable", () => {
    expect(manifest.shortcuts.map((shortcut) => shortcut.url)).toEqual([
      "/purchases/new",
      "/ledger",
    ]);
    for (const shortcut of manifest.shortcuts) {
      for (const icon of shortcut.icons ?? []) {
        expect(existsSync(`${publicDir}${icon.src.replace(/^\//, "")}`)).toBe(
          true,
        );
      }
    }
  });
});

describe("service worker contracts", () => {
  it("scopes its cache to a build id, not the release version", () => {
    expect(sw).toContain('searchParams.get("v")');
    expect(sw).toContain("const CACHE_VERSION = `${CACHE_PREFIX}${BUILD_ID}`");
    expect(sw).not.toMatch(/gt-v\d+\.\d+\.\d+/);
  });

  it("waits for an explicit activation request", () => {
    expect(sw).toMatch(/addEventListener\("message"/);
    expect(sw).toContain('event.data.type === "SKIP_WAITING"');
    expect(sw.match(/self\.skipWaiting\(\)/g)).toHaveLength(1);
  });

  it("never writes navigation HTML to Cache Storage", () => {
    const start = sw.indexOf('request.mode === "navigate"');
    const end = sw.indexOf('url.pathname === "/manifest.webmanifest"');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const navigateBlock = sw.slice(start, end);
    expect(navigateBlock).toMatch(/fetch\(request\)/);
    expect(navigateBlock).not.toMatch(/cache\.(put|add)/);
    expect(navigateBlock).toContain("offlineResponse");
  });

  it("bypasses Supabase, auth data and cross-origin requests", () => {
    expect(sw).toContain("isSupabaseRequest");
    expect(sw).toContain("/rest/v1/");
    expect(sw).toContain("/auth/v1/");
    expect(sw).toContain('if (url.origin !== self.location.origin) return;');
    expect(sw).toMatch(/request\.method !== "GET"\) return;/);
  });

  it("refreshes the manifest instead of pinning it", () => {
    expect(sw).toContain("networkFirstManifest");
    expect(sw).toMatch(/manifest\.webmanifest[\s\S]*networkFirstManifest/);
    expect(sw).not.toMatch(/p === "\/manifest\.webmanifest"/);
  });

  it("precaches the offline document and the chunks it renders with", () => {
    expect(sw).toContain("precacheOffline");
    expect(sw).toContain("(?:src|href)");
    expect(sw).toContain("/_next/static/");
    expect(sw).toContain("cache.put(OFFLINE_URL, response)");
    expect(sw).toContain("You are offline");
  });

  it("marks the inline offline fallback as uncacheable and data-free", () => {
    expect(sw).toContain('"Cache-Control": "no-store"');
    expect(sw).toContain("nothing is stored on this device");
  });

  it("deletes only its own old caches", () => {
    expect(sw).toContain('key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION');
  });
});
