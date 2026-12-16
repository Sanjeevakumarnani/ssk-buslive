/* SSK BusLive service worker v6: network-first for app shell (never stale logo/code),
   cache fallback offline; live data + archive always network, never cached. */
const CACHE = "ssk-buslive-v6";
const SHELL = ["./", "index.html", "styles.css?v=6", "app.js?v=6", "manifest.webmanifest",
  "logo-mark.png?v=6", "logo-full.png?v=6", "icons/icon-32.png?v=6", "icons/icon-180.png?v=6",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return; // live data/tiles/fonts: network only
  if (url.pathname.startsWith("/feed/")) return; // archive JSON: always fresh
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
      return res;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ||
      (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))
  );
});
