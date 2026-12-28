const CACHE = 'ryncorp-v3';
const OFFLINE_ALLOWED_PATHS = new Set([
  '/',
  '/home',
  '/index.html',
  '/network-offers',
  '/network-offers.html',
  '/network-payment',
  '/network-payment.html'
]);
const ASSETS = [
  '/',
  '/home',
  '/network-offers',
  '/network-payment',
  '/styles.css',
  '/site-shell.css',
  '/site-shell.js',
  '/icons.css',
  '/app.js',
  '/manifest.json',
  '/network-offers.json',
  '/images/RYNCORPLOGO.png',
  '/images/icon-192.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.allSettled(
        ASSETS.map(url =>
          fetch(url, { cache: 'reload' }).then(res => {
            if (res && res.ok && !res.redirected) {
              return cache.put(url, res);
            }
          }).catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname.endsWith('.apk')) return;

  if (event.request.mode === 'navigate' && !OFFLINE_ALLOWED_PATHS.has(url.pathname)) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(
          '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | Ryncorp</title><style>body{font-family:sans-serif;background:#0b1220;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:1.5rem;text-align:center}a{color:#f5cf6b;font-weight:700}</style></head><body><main><h1>Internet Connection Required</h1><p>This section requires an active internet connection. You can still open RynCorp Network Solutions to buy data bundles.</p><p><a href="/network-offers">Open RynCorp Network Solutions</a></p></main></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        )
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(res => {
        if (res && res.status === 200 && !res.redirected) {
          const clone = res.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
