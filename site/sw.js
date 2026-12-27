// Réseau d'abord, copie locale si le réseau manque.
const CACHE = 'atlas-v75';
// Les drapeaux changent rarement : gardés à part, ils ne sont pas retéléchargés à chaque version.
const DRAPEAUX = 'atlas-drapeaux';
const drapeaux = () => Promise.all([caches.open(DRAPEAUX), fetch('data/pays.json').then(r => r.json())])
  .then(([c, pays]) => Promise.all(Object.values(pays).map(p => `flags/${p.code}.svg`).map(async u => await c.match(u) || c.add(u).catch(() => {}))))
  .catch(() => {});
const BASE = ['./', 'data/empire-zones.geojson', 'style.css', 'app.js', 'icone.svg', 'icone-180.png', 'manifest.webmanifest', 'vendor/maplibre-gl.js', 'vendor/maplibre-gl.css',
  'data/frontieres.geojson', 'data/pays.json', 'data/alliances.json', 'data/dossiers.json', 'data/acteurs.json', 'data/contextes.json', 'data/zones.geojson', 'data/nucleaire.json', 'data/partis.json', 'data/empire.json', 'data/dynamique.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE).then(() => c.add('data/actus.json').catch(() => {}))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(k => k !== CACHE && k !== DRAPEAUX).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(drapeaux)));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const reseau = fetch(request).then(r => {
    if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(request, copie))); }
    return r;
  });
  e.waitUntil(reseau.catch(() => {}));
  // Sur un réseau qui traîne, la copie locale répond au bout de 4 secondes ; le réseau finit de la mettre à jour.
  const attente = new Promise(suite => setTimeout(suite, 4000)).then(() => caches.match(request)).then(r => r ?? reseau);
  e.respondWith(Promise.race([reseau, attente]).catch(() => caches.match(request).then(r => r ?? Response.error())));
});
