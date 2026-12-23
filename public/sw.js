/* Офлайн-заглушка. Страницы не кэшируем: личные не должны оставаться на общем телефоне, а публичные устаревают. */
const CACHE = "arena-one-v2";

/** Заглушка и всё, на что она ссылается: стили, скрипты, шрифты, знак. */
async function saveShell() {
  const page = await fetch("/offline", { cache: "reload" });
  if (!page.ok) throw new Error(`/offline: ${page.status}`);
  const files = (await page.clone().text()).match(/\/(?:_next\/static|fonts|icons)\/[^"'\\\s]+/g) ?? [];
  const cache = await caches.open(CACHE);
  await Promise.all([cache.put("/offline", page), cache.addAll([...new Set(files)])]);
}

self.addEventListener("install", (e) => e.waitUntil(saveShell().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const { request } = e;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin) return;
  if (request.mode === "navigate") e.respondWith(fetch(request).catch(() => caches.match("/offline")));
  // Со связью файлы отдаёт обычный кэш браузера, копия нужна только заглушке
  else if (/^\/(_next\/static|fonts|icons)\//.test(pathname)) e.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()));
});
