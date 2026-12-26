// Returning visitors keep whatever this worker stores, so the version below
// decides when they start seeing a new design. Bump it when the site ships
// a visual change; the old cache is deleted on the next visit.
const VERSION = '2026-12-20';
const CACHE = 'ryncorp-' + VERSION;

// Offline fallbacks: what a visitor needs when the network is gone.
const PRECACHE = ['/home', '/index.html', '/styles.css', '/site-shell.css', '/site-shell.js', '/manifest.json'];

// Pages, styles, scripts and data come from the network first, so a deploy is
// visible on the next visit. Images, fonts and media come from the cache first
// because they rarely change.
const FROM_NETWORK = /\.(?:html|css|js|mjs|json|xml|webmanifest)$/i;
const FROM_CACHE = /\.(?:png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|mp4|pdf)$/i;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// The ?v= hashes in the pages are only there to bust caches; the cache name
// above does that, so every variant shares one entry instead of its own.
function cacheKey(request) {
  const url = new URL(typeof request === 'string' ? request : request.url);
  url.search = '';
  return url.toString();
}

function store(request, response) {
  if (!response || response.status !== 200 || response.type === 'opaque') return response;
  const copy = response.clone();
  caches.open(CACHE)
    .then(cache => cache.put(cacheKey(request), copy))
    .catch(() => {});
  return response;
}

function fromCacheFirst(request) {
  return caches.match(cacheKey(request)).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => store(request, response));
  });
}

function fromNetworkFirst(request) {
  return fetch(request, { cache: 'no-cache' })
    .then(response => store(request, response))
    .catch(() => caches.match(cacheKey(request))
      .then(cached => cached || caches.match(new URL('/index.html', self.location.origin).toString()))
      .then(cached => cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })));
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.apk')) return;

  if (request.mode === 'navigate' || FROM_NETWORK.test(url.pathname)) {
    event.respondWith(fromNetworkFirst(request));
    return;
  }

  if (FROM_CACHE.test(url.pathname)) {
    event.respondWith(fromCacheFirst(request));
  }
});
