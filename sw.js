// Eigene Dateien immer frisch laden (Updates sofort sichtbar), offline aus dem Speicher; die 3D-Bibliothek bleibt dauerhaft gespeichert.
const C = 'freie-fahrt';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const own = r.url.startsWith(self.location.origin), lib = r.url.includes('cdn.jsdelivr.net/npm/three@'); if (!own && !lib) return;
  const put = x => { if (x && (x.ok || x.type === 'opaque')) { const c = x.clone(); caches.open(C).then(k => k.put(r, c)); } return x; };
  e.respondWith(lib ? caches.match(r).then(m => m || fetch(r).then(put)) : fetch(r, { cache: 'no-cache' }).then(put).catch(() => caches.match(r, { ignoreSearch: true })));
});
