const CACHE_NAME = 'bhaven-works-v7.13.0';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './logo.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(async () => {
        try {
          const cache = await caches.open(CACHE_NAME);
          await Promise.allSettled(['./film-wide.mp4','./film-phone.mp4'].map(src=>cache.add(src)));
        } catch (_) {} // Video is optional.
        return self.skipWaiting();
      })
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

  // Offline video playback (including single-range media requests).
  if (['./film-wide.mp4','./film-phone.mp4'].some(f=>url.pathname===new URL(f,self.location.href).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const clip = await cache.match(url.origin+url.pathname);
      if (!clip) return fetch(req);
      const range = req.headers.get('Range');
      if (!range) return clip;
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) return fetch(req);
      const buf = await clip.arrayBuffer();
      const len = buf.byteLength;
      const first = Number(match[1]);
      const last = match[2] ? Math.min(len-1,Number(match[2])) : len-1;
      if (first>last) return new Response(null,{status:416, headers:{'Content-Range':'bytes */'+len}});
      return new Response(buf.slice(first,last+1), {status:206,headers:{
        'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':String(last-first+1),
        'Content-Range':'bytes '+first+'-'+last+'/'+len
      }});
    })());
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
