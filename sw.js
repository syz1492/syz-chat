const CACHE = "syz-chat-v29";
const SHELL = ["./", "index.html", "admin.html", "assets/base.css", "assets/chat.css", "assets/admin.css", "assets/theme.js", "assets/app.js", "assets/admin.js", "assets/games.js", "assets/config.js", "assets/emperor.css", "assets/emperor.js", "assets/emperor-bg.svg", "assets/emperor-dragon-art.png", "assets/emperor-dragon-real.png", "assets/emperor-dragon-real-transparent.png", "assets/emperor-static-dragon-final.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("index.html")))
  );
});
