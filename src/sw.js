// Keeps the app working without a connection. Built by vite.config.ts.
const APP_CACHE = 'dibber-app-__VERSION__';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon.svg', '__FILES__'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('dibber-app-') && name !== APP_CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    // Newest page when online, saved page when not.
    event.respondWith(fetch(request).catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true })));
  } else {
    // Everything else has its version in its name, so a saved copy is never stale.
    event.respondWith(caches.match(request, { ignoreVary: true }).then((saved) => saved ?? fetch(request)));
  }
});
