const version = "ruvy-v2";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const index = await fetch("/", { cache: "reload" });
      const html = await index.clone().text();
      await cache.put("/", index);
      await cache.addAll([
        "/app.webmanifest",
        "/walks.svg",
        "/ruvi-192.png",
        "/ruvi-512.png",
        ...Array.from(
          html.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g),
          (m) => m[1],
        ),
      ]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if ((k.startsWith("ruvi-") || k.startsWith("ruvy-")) && k !== version)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      if (req.mode === "navigate")
        try {
          const res = await fetch(req);
          if (res.ok) await cache.put("/", res.clone());
          return res;
        } catch {
          return cache.match("/");
        }
      const old = await cache.match(req);
      if (old) return old;
      const response = await fetch(req);
      if (response.ok) await cache.put(req, response.clone());
      return response;
    })(),
  );
});
