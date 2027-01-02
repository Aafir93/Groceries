// Our Family Basket service worker.
// Caches ONLY the app shell (HTML/CSS/JS/icons) so the app opens
// instantly and offline. Firebase / Google API requests are never
// cached here — Firestore handles its own offline cache.
//
// Bump CACHE_VERSION whenever you change app files, so phones
// pick up the new version.
const CACHE_VERSION = "family-groceries-v325";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css?v=325",
  "./app.js?v=325",
  "./config.js?v=325",
  "./seed.js?v=325",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  // v93: fetch the shell with cache:"reload" so a stale HTTP
  // cache can never seed the new cache with old code, then
  // activate immediately (no waiting for all tabs to close).
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => Promise.all(APP_SHELL.map((url) =>
        fetch(new Request(url, { cache: "reload" }))
          .then((resp) => {
            if (!resp.ok)
              throw new Error(url + " " + resp.status);
            return cache.put(url, resp);
          }))))
      .then(() => self.skipWaiting())
  );
});

// v93: page asks a waiting worker to activate now; the page
// then clears stale caches and reloads once.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING")
    self.skipWaiting();
});

// v93: clear ALL stale app caches on activate, then claim.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Never intercept Firebase / Google APIs or non-GET requests.
  const isApi =
    url.hostname.endsWith("googleapis.com") ||
    url.hostname.endsWith("gstatic.com") ||
    url.hostname.endsWith("firebaseio.com") ||
    url.hostname.endsWith("firebaseapp.com");
  if (event.request.method !== "GET" || isApi) return;

  // App shell: NETWORK-FIRST (cache fallback offline). Cache-first
  // kept shared editors on an old app version, which looked like
  // "live editing is not updating". Fresh code when online always.
  event.respondWith(
    fetch(event.request, { cache: "no-store" }).then((resp) => {
      // v285: never cache live-check / share-link URLs (they
      // carry the token and must always hit the network);
      // navigations are cached only as the plain shell.
      if (url.searchParams.has("livecheck")) return resp;
      const copy = resp.clone();
      const shellCopy = resp.clone();
      caches.open(CACHE_VERSION).then((c) => {
        if (event.request.mode !== "navigate" &&
            !url.searchParams.has("loan") &&
            !url.searchParams.has("live"))
          c.put(event.request, copy);
        // v285: a share-link navigation (?loan=…) is the same
        // shell; also cache it as index.html so a bare
        // home-screen reopen works offline and restores the
        // summary instead of the login window.
        if (event.request.mode === "navigate" && resp.ok)
          c.put("./index.html", shellCopy);
      });
      return resp;
    }).catch(() => caches.match(event.request)
      .then((cached) => cached || caches.match("./index.html")))
  );
});
