// Service Worker leve para habilitar instalação nativa de Desktop/Mobile App (PWA)
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Pass-through: mantém os dados de estoque sempre em tempo real
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
