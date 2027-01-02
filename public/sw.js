const CACHE_PREFIX = 'devu-drive-pwa-';
const CACHE_NAME = `${CACHE_PREFIX}__DEVU_RELEASE__`;
const SHELL = '/index.html';
const LOCAL_ASSETS = [
  SHELL, '/pwa.js', '/manifest.webmanifest', '/icons/drive.svg', '/icons/drive-180.png',
  '/icons/drive-192.png', '/icons/drive-512.png', '/kachiguda.json', '/street-names.json'
];
const CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',
  'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.js',
  'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.css'
];
const CACHED_URLS = new Set([...LOCAL_ASSETS, ...CDN_ASSETS].map(url => new URL(url, self.location).href));
const BASEMAP = 'https://tiles.openfreemap.org/styles/liberty';

self.addEventListener('install', event => {
  // Keep the previous version usable until the entire new offline pack has downloaded.
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll([
    ...LOCAL_ASSETS.map(url => new Request(url, {cache: 'no-cache', priority: 'low'})),
    ...CDN_ASSETS.map(url => new Request(url, {mode: 'cors', priority: 'low'}))
  ])));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});

async function cached(url, request) {
  const cache = await caches.open(CACHE_NAME);
  return await cache.match(url) || fetch(request);
}

async function basemap(request) {
  try {
    const response = await fetch(request, {signal: AbortSignal.timeout(3500)});
    if (response.ok) return response;
    console.warn('Devu Drive basemap unavailable:', response.status);
  } catch (error) {
    console.warn('Devu Drive basemap unavailable:', error);
  }
  // Keep the layer anchor used by the ride overlay without downloading external tiles.
  return Response.json({
    version: 8, sources: {},
    layers: [{id: 'building', type: 'background', paint: {'background-color': '#102132'}}]
  });
}

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Any page path without a file extension is the game (#383), as Azure's navigation fallback serves it online.
  // Folders the hosting config excludes keep their own pages, such as the /recognition/ benchmark.
  if (request.mode === 'navigate' && url.origin === self.location.origin &&
      (url.pathname === SHELL || !/\.[^/]*$/.test(url.pathname) && !/^\/(recognition|icons)(\/|$)/.test(url.pathname))) {
    event.respondWith(cached(SHELL, request));
  } else if (CACHED_URLS.has(url.href)) {
    event.respondWith(cached(url.href, request));
  } else if (url.href === BASEMAP) {
    event.respondWith(basemap(request));
  }
});
