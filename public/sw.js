const CACHE_VERSION = 'aurumdesk-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const API_CACHE = `${CACHE_VERSION}-api`;

const SHELL_ASSETS = ['/', '/icon.svg'];

const NEVER_CACHE_PREFIXES = [
  '/api/auth/',
  '/api/ctrader/',
  '/api/billing/',
  '/api/admin/',
  '/api/telemetry/',
  '/api/webhooks/',
  '/api/chat/',
  '/api/ai/',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== API_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isImmutableStaticAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/images/') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.woff2') ||
    url.hostname === 'fonts.gstatic.com'
  );
}

function isCacheableMarketApi(url) {
  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return false;
  }
  return (
    url.pathname === '/api/market/candles' ||
    url.pathname === '/api/copy-trading/traders'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept Vite dev HMR/source module requests
  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/src/') &&
      !url.pathname.startsWith('/src/assets/images/')
  ) {
    return;
  }

  // Cache-first for hashed bundles, WebP/SVG assets, and fonts
  if (isImmutableStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const fresh = await fetch(request);
        if (fresh.ok) {
          cache.put(request, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  // Stale-while-revalidate for public read-only market/directory endpoints
  if (isCacheableMarketApi(url)) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((fresh) => {
            if (fresh.ok) {
              cache.put(request, fresh.clone());
            }
            return fresh;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
    return;
  }

  // Navigation fallback for offline shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE);
        return (await cache.match('/')) || Response.error();
      })
    );
  }
});
