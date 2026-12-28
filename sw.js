// Our Family Basket service worker.
// Caches ONLY the app shell (HTML/CSS/JS/icons) so the app opens
// instantly and offline. Firebase / Google API requests are never
// cached here — Firestore handles its own offline cache.
//
// Bump CACHE_VERSION whenever you change app files, so phones
// pick up the new version.
const CACHE_VERSION = "family-groceries-v30";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css?v=30",
  "./app.js?v=30",
  "./config.js?v=30",
  "./seed.js?v=30",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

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
      const copy = resp.clone();
      caches.open(CACHE_VERSION).then((c) => c.put(event.request, copy));
      return resp;
    }).catch(() => caches.match(event.request)
      .then((cached) => cached || caches.match("./index.html")))
  );
});
