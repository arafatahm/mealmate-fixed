// Meal Mate offline service worker.
// Caches the app files so the app opens and works offline.
// Firebase / Firestore / CDN requests are NEVER cached here —
// they always go to the network, so sync always uses fresh data.

const MEAL_MATE_CACHE = 'meal-mate-v1';
const MEAL_MATE_FILES = [
  './',
  './index.html',
  './meal-mate-icon-only.png',
  './native-share.js',
  './native-live-update.js',
  './html2canvas.min.js',
  './manifest.webmanifest'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(MEAL_MATE_CACHE)
      .then(function (cache) { return cache.addAll(MEAL_MATE_FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== MEAL_MATE_CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isOfflineCacheable(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  // Only cache files from this same app origin.
  if (url.origin !== self.location.origin) return false;
  return true;
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  // Firebase, Firestore, Google and CDN requests: network only, never cached.
  if (!isOfflineCacheable(request)) return;
  // App pages: try the network first, fall back to the cached copy offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        const copy = response.clone();
        caches.open(MEAL_MATE_CACHE).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match('./index.html');
      })
    );
    return;
  }
  // App files (JS, CSS, images, manifest): cache first, network as backup.
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(MEAL_MATE_CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
