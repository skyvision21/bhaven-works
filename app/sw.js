const CACHE_NAME = 'bhaven-works-v7.18.1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './KoPubWorld-Dotum-Medium.woff2',
  './NanumSquareRoundB.woff2',
  './NanumSquareRoundEB.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('bhaven-works-') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Never cache Google Apps Script API calls or POST requests
  if (req.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Network-first. 캐시 키에서 주소 뒤 ?api= ?token= ?mode= 등을 빼서 토큰이 캐시에 남지 않게 함
  const cacheKey = new Request(url.origin + url.pathname);

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)));
        }
        return res;
      })
      .catch(() => caches.match(cacheKey).then((cached) => cached || caches.match('./index.html', { ignoreSearch: true })))
  );
});
