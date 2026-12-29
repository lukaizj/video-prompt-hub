const CACHE_NAME = 'vph-static-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const isWorks = /\/works\.js$/.test(u.pathname) && u.searchParams.get('v');
  const isShard = /\/prompts\/[^/]+\.json$/.test(u.pathname) && u.searchParams.get('v');
  if (!isWorks && !isShard) return;
  e.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            cache.keys().then((keys) => keys.forEach((k) => {
              const ku = new URL(k.url);
              if (ku.pathname === u.pathname && k.url !== req.url) cache.delete(k);
            }));
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        });
      })
    )
  );
});
