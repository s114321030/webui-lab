const CACHE_NAME = 'webui-pwa-v11';
const APP_BASE_URL = new URL('./', self.location.href);
const APP_API_PATH = new URL('api/', APP_BASE_URL).pathname;
const PRECACHE_URLS = [
  '',
  'index.html',
  'product.html',
  'category.html',
  'search.html',
  'manifest.json',
  'css/style.css',
  'js/auth.js',
  'js/app.js',
  'js/components.js',
  'js/legacy-redirect.js',
  'js/products.js',
  'js/pwa.js',
  'js/theme.js',
  'assets/favicon.svg',
  'assets/pwa-icon.svg'
].map((path) => new URL(path, APP_BASE_URL).href);

const cacheResponse = async (cacheKey, response) => {
  if (!response.ok) return;

  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(cacheKey, response.clone());
  } catch (error) {
    console.error('Failed to cache response:', error);
  }
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith('webui-pwa-') && cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== 'GET'
    || url.origin !== self.location.origin
    || url.pathname.startsWith(APP_API_PATH)
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    const cacheKey = `${url.origin}${url.pathname}`;
    event.respondWith(
      fetch(request)
        .then((response) => {
          return cacheResponse(cacheKey, response).then(() => response);
        })
        .catch(async (error) => {
          const cachedPage = await caches.match(cacheKey);
          if (cachedPage) return cachedPage;

          const cachedHome = await caches.match(APP_BASE_URL.href);
          if (cachedHome) return cachedHome;
          throw error;
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => cachedResponse || fetch(request).then((response) => {
        return cacheResponse(request, response).then(() => response);
      }))
  );
});
