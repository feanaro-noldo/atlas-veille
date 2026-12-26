// Réseau d'abord, copie locale si le réseau manque.
const CACHE = 'atlas-v26';
const BASE = ['./', 'style.css', 'app.js', 'icone.svg', 'icone-180.png', 'manifest.webmanifest', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css',
  'data/frontieres.geojson', 'data/pays.json', 'data/alliances.json', 'data/dossiers.json', 'data/acteurs.json', 'data/contextes.json', 'data/zones.geojson', 'data/dynamique.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE).then(() => c.add('data/actus.json').catch(() => {}))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(fetch(request).then(r => {
    if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(request, copie))); }
    return r;
  }).catch(() => caches.match(request).then(r => r ?? Response.error())));
});
