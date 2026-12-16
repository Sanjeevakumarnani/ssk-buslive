/* SSK BusLive service worker: app-shell cache; live data always network-first and never faked offline. */
const CACHE = "ssk-buslive-v5";
const SHELL = ["./", "index.html", "styles.css", "app.js", "manifest.webmanifest", "logo-mark.png", "icons/icon-192.png", "icons/icon-512.png", "vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // tiles/fonts/live data: network only, never SW-cached
  const isLiveData = url.hostname.includes("reclaim.city");
  if (isLiveData) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => hit))
  );
});
