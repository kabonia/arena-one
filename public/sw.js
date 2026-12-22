/* Офлайн-заглушка. Личные страницы не кэшируем: на общем телефоне они не должны оставаться. */
const CACHE = "arena-one-v1";
const SHELL = ["/offline", "/icons/icon-192.png", "/fonts/sofia-sans-cyrillic-wght-normal.woff2", "/fonts/sofia-sans-extra-condensed-cyrillic-wght-normal.woff2"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (request.mode === "navigate") return e.respondWith(fetch(request).catch(() => caches.match("/offline")));
  const { pathname } = new URL(request.url);
  if (!/^\/(_next\/static|fonts|icons|av)\//.test(pathname)) return;
  e.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy))); }
    return res;
  })));
});
