/* Offline-Betrieb: App-Dateien aus dem Cache, im Hintergrund aktualisieren. Google-Anfragen werden nie zwischengespeichert. */
const CACHE = 'logbuch-v2';
const FILES = ['./', 'index.html', 'analyse.js', 'demo.js', 'sync.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    /* no-cache: immer beim Server nachfragen, nicht den Browser-Zwischenspeicher (GitHub Pages erlaubt dort bis zu 10 Minuten Verzögerung) */
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r && r.ok) return c.put(e.request, r.clone()).then(() => r); return r; }).catch(() => null);
    e.waitUntil(net);
    return hit || (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
