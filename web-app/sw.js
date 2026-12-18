/* LibraVault service worker — app shell only, never cache archive.org media/API */
const CACHE = 'libravault-shell-v2';
const SHELL = ['/', '/index.html', '/manifest.json', '/css/tokens.css', '/css/layout.css', '/css/components.css', '/css/players.css', '/js/app.js', '/icons/icon-192.png', '/icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/index.html')));
    return;
  }
  if (/\.(css|js|png|json)$/.test(url.pathname)) {
    // Network-first so code fixes reach visitors immediately; cache is
    // only the offline fallback (cache-first froze old JS forever).
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request)));
  }
});
