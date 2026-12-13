"use strict";

const prefix = "re2020-house-" + self.registration.scope + "-";
const release = prefix + "walkthrough-10";
const home = new URL("index.html", self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const response = await fetch(home, { cache: "reload" });
    if (!response.ok) throw new Error("Missing application shell");
    const html = await response.clone().text();
    const urls = [...html.matchAll(/(?:src|href)="([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)]
      .map(match => new URL(match[1], home).href);
    if (!urls.length) throw new Error("Empty asset list");
    const cache = await caches.open(release);
    await cache.addAll(urls.map(url => new Request(url, { cache: "reload" })));
    await cache.put(home, response);
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== release) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const path = request.url.split("?")[0];
  const navigation = request.mode === "navigate" && (path === home || path === self.registration.scope);
  event.respondWith((async () => {
    const cache = await caches.open(release);
    if (navigation) {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
      } catch {}
      return await cache.match(home) || Response.error();
    }
    return await cache.match(request) || fetch(request);
  })());
});
