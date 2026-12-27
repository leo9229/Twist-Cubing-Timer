const PREFIX = 'twist-pwa-' + self.registration.scope + '-';
const CACHE = PREFIX + 'twist2-settingslabels-42';
const ASSETS = ['./phase-splits.js?v=1','./twist-seven.ttf','./dusk.webp','./welcome-nav-v2.js?v=settingslabels1','./smart-cube.js?v=gyro1','./twist2.css?v=settingsactions1','./twist2.js?v=widgets2','./battle-elo-v4.js','./drills.js?v=names1','./btcube-2.0.1.mjs','./timers-v1.js?modes=1','./index.html', './icon-180.png', './icon-192.png', './icon-512.png', './manifest.webmanifest'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, {cache:'no-store'});
        if (response.ok) await cache.put('./index.html', response.clone());
        return response;
      } catch {
        return (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  const known = ASSETS.some(path => new URL(path, self.registration.scope).href === request.url);
  if (!known) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
