
const CACHE_NAME = 'bd-tube-shell-v3';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './offline.html',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// INSTALL
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
  );

  self.skipWaiting();
});

// ACTIVATE
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

// FETCH + OFFLINE SUPPORT
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Only cache same-origin files
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy);
          });
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);

        if (cached) return cached;

        if (request.mode === 'navigate') {
          return (
            await caches.match('./offline.html')
          ) || new Response(
            'You are offline. Please check your internet connection.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain'
              }
            }
          );
        }

        return new Response('Offline', {
          status: 503,
          statusText: 'Offline'
        });
      })
  );
});

// BACKGROUND SYNC
self.addEventListener('sync', event => {
  if (event.tag === 'bdtube-background-sync') {
    event.waitUntil(
      self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      }).then(clients => {
        clients.forEach(client => {
          client.postMessage({
            type: 'BDTUBE_BACKGROUND_SYNC'
          });
        });
      })
    );
  }
});

// PERIODIC BACKGROUND SYNC
self.addEventListener('periodicsync', event => {
  if (event.tag === 'bdtube-periodic-sync') {
    event.waitUntil(
      self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      }).then(clients => {
        clients.forEach(client => {
          client.postMessage({
            type: 'BDTUBE_PERIODIC_SYNC'
          });
        });
      })
    );
  }
});

// SERVICE WORKER MESSAGE
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
