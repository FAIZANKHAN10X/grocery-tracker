/* Grocery Tracker service worker
 *
 * Scope of this worker is deliberately narrow:
 *   - cache build-versioned static assets and one data-free offline document;
 *   - never cache navigation HTML, RSC payloads, Supabase responses, auth
 *     responses or mutations.
 *
 * The cache name comes from the registration URL (`/sw.js?v=<build id>`) so a
 * new deployment always starts with a clean cache, regardless of whether the
 * release version changed. This worker never calls skipWaiting on its own:
 * an update is offered to the page, and the page asks for it only after the
 * user chooses to reload.
 */
const BUILD_ID = (
  new URL(self.location.href).searchParams.get("v") || "dev"
).slice(0, 64);
const CACHE_PREFIX = "gt-";
const CACHE_VERSION = `${CACHE_PREFIX}${BUILD_ID}`;
const OFFLINE_URL = "/offline";

/* Static, data-free files. The offline document and the static chunks it
 * references are cached separately during install. */
const PRECACHE = [
  "/favicon.svg",
  "/favicon-32.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
];

const OFFLINE_FALLBACK = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Offline · Grocery Tracker</title>
<style>
  :root {
    color-scheme: light dark;
    --canvas: #f2f2f7;
    --ink: #000000;
    --muted: #545458;
    --brand: #0f4fb5;
    --on-brand: #ffffff;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --canvas: #000000;
      --ink: #ffffff;
      --muted: #c7c7cc;
      --brand: #8ab4ff;
      --on-brand: #000000;
    }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100dvh; }
  body {
    display: grid;
    place-items: center;
    padding: max(1.5rem, env(safe-area-inset-top)) 1.25rem
      max(1.5rem, env(safe-area-inset-bottom));
    background: var(--canvas);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI",
      Roboto, sans-serif;
    text-align: center;
  }
  main { max-width: 22rem; }
  .eyebrow {
    margin: 0 0 0.5rem;
    color: var(--brand);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  h1 { margin: 0 0 0.75rem; font-size: 1.25rem; }
  p { margin: 0 0 1.25rem; color: var(--muted); font-size: 0.9375rem; line-height: 1.45; }
  button {
    min-height: 44px;
    padding: 0 1.25rem;
    border: 0;
    border-radius: 9999px;
    background: var(--brand);
    color: var(--on-brand);
    font: inherit;
    font-size: 0.875rem;
    font-weight: 600;
  }
</style>
</head>
<body>
<main>
  <p class="eyebrow">Offline</p>
  <h1>You are offline</h1>
  <p>Reconnect to load live data and save changes. Purchases, balances and
  payments need a network connection, and nothing is stored on this device
  while you are offline.</p>
  <button type="button" onclick="location.reload()">Try again</button>
</main>
</body>
</html>`;

/** Cache the offline document and the static chunks it needs to render. */
async function precacheOffline(cache) {
  try {
    const response = await fetch(OFFLINE_URL, { cache: "reload" });
    if (!response.ok) return;

    const html = await response.clone().text();
    await cache.put(OFFLINE_URL, response);

    const assets = new Set();
    const pattern = /(?:src|href)="(\/_next\/static\/[^"\\\s]+)"/g;
    for (const match of html.matchAll(pattern)) assets.add(match[1]);
    await Promise.all(
      [...assets].map((url) => cache.add(url).catch(() => undefined)),
    );
  } catch {
    // Offline during install: the inline fallback still covers navigations.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      // One missing icon must not abort the install and kill offline support.
      await Promise.all(
        PRECACHE.map((url) => cache.add(url).catch(() => undefined)),
      );
      await precacheOffline(cache);
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_VERSION,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

/* The page asks for activation only after the user chooses to update. */
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

function isSupabaseRequest(url) {
  return (
    url.hostname.endsWith("supabase.co") ||
    url.hostname.endsWith("supabase.in") ||
    url.pathname.includes("/rest/v1/") ||
    url.pathname.includes("/auth/v1/") ||
    url.pathname.includes("/realtime/v1/") ||
    url.pathname.includes("/storage/v1/") ||
    url.pathname.includes("/functions/v1/")
  );
}

function isStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  return (
    p.startsWith("/_next/static/") ||
    p.startsWith("/icons/") ||
    p === "/favicon.svg" ||
    p === "/favicon-32.png" ||
    p.endsWith(".woff") ||
    p.endsWith(".woff2") ||
    p.endsWith(".ttf") ||
    p.endsWith(".otf")
  );
}

async function offlineResponse() {
  try {
    const cache = await caches.open(CACHE_VERSION);
    const cached = await cache.match(OFFLINE_URL);
    if (cached) return cached;
  } catch {
    // Fall through to the inline document.
  }

  return new Response(OFFLINE_FALLBACK, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/** Static assets are content-hashed (or stable icons), so cache-first is safe. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}

/** The manifest must be refreshable: a stale one can pin old metadata. */
async function networkFirstManifest(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response && response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error("manifest-unavailable");
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept or cache Supabase / API data.
  if (isSupabaseRequest(url)) return;

  // Cross-origin requests stay network-only.
  if (url.origin !== self.location.origin) return;

  // Navigations: network-only. Response HTML contains user data (server-
  // rendered totals, balances, purchase rows), so it must never enter Cache
  // Storage. Offline navigations fall back to the data-free /offline page.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          return offlineResponse();
        }
      })(),
    );
    return;
  }

  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(networkFirstManifest(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }

  // Everything else (RSC payloads, data routes, auth routes, mutations):
  // network only — no cache.
});
