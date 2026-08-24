/* Grocery Tracker service worker
 * Caches static app shell/assets only.
 * Never caches Supabase API, dynamic data, or local config.
 */
const CACHE_VERSION = "gt-static-v1";
const PRECACHE = [
  "/offline",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/favicon-32.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      // Cache each precache entry independently: one missing icon must not
      // abort the install and kill offline support for everyone.
      Promise.all(
        PRECACHE.map((url) =>
          cache.add(url).catch(() => undefined),
        ),
      ).then(() => self.skipWaiting()),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isSupabaseRequest(url) {
  return (
    url.hostname.endsWith("supabase.co") ||
    url.hostname.endsWith("supabase.in") ||
    url.pathname.includes("/rest/v1/") ||
    url.pathname.includes("/auth/v1/") ||
    url.pathname.includes("/realtime/v1/") ||
    url.pathname.includes("/storage/v1/")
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
    p === "/manifest.webmanifest" ||
    p.endsWith(".woff") ||
    p.endsWith(".woff2") ||
    p.endsWith(".ttf") ||
    p.endsWith(".otf")
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept or cache Supabase / API data
  if (isSupabaseRequest(url)) return;

  // Cross-origin (except we only cache same-origin static): network only
  if (url.origin !== self.location.origin) return;

  // App shell navigations: network-first, caching the latest successful HTML.
  // Offline falls back to the most recent cached page, then /offline — so a
  // deploy never leaves a stale shell referencing dead hashed chunks.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE_VERSION).then((cache) => {
              void cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_VERSION);
          return (
            (await cache.match(request)) ||
            (await cache.match("/offline")) ||
            new Response("You are offline.", { status: 503 })
          );
        }),
    );
    return;
  }

  // Static assets: cache-first, then network and cache
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (
              response &&
              response.ok &&
              (response.type === "basic" || response.type === "cors")
            ) {
              const copy = response.clone();
              void caches.open(CACHE_VERSION).then((cache) => {
                void cache.put(request, copy);
              });
            }
            return response;
          })
          .catch(() => cached);
      }),
    );
  }

  // Everything else (RSC payloads, data routes, etc.): network only — no cache
});
