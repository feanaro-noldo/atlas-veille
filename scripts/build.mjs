// Prépare les frontières, les fiches fixes, les drapeaux et la carte vendue avec le site.
// Usage : npm run build (les fichiers produits sont versionnés).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { appliquer } from './diplomatie-lib.mjs';
const require = createRequire(import.meta.url);
const world = require('world-countries');

// Point de vue français de Natural Earth.
const SRC = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_fra.geojson';
const tmp = 'node_modules/.cache-ne.geojson';
if (!fs.existsSync(tmp)) {
  const r = await fetch(SRC);
  if (!r.ok) throw new Error(`Frontières : HTTP ${r.status}`);
  fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
}
const FIX = { SDS: 'SSD', SAH: 'ESH', PSX: 'PSE', KOS: 'UNK', ALD: 'ALA', ESB: 'CYP', WSB: 'CYP' };
const byCode = new Map(world.map(c => [c.cca3, c]));
const geo = JSON.parse(fs.readFileSync(tmp));
geo.features = geo.features.map(f => {
  const a3 = FIX[f.properties.ADM0_A3] ?? f.properties.ADM0_A3;
  return { type: 'Feature', geometry: f.geometry,
    properties: { id: byCode.has(a3) ? a3 : '', name: f.properties.NAME_FR,
      x: f.properties.LABEL_X, y: f.properties.LABEL_Y, z: f.properties.MIN_LABEL } };
});
fs.writeFileSync('node_modules/.cache-slim.geojson', JSON.stringify(geo));
execFileSync('npx', ['mapshaper', 'node_modules/.cache-slim.geojson', '-simplify', '7%', 'keep-shapes',
  '-o', 'precision=0.001', 'force', 'site/data/frontieres.geojson'], { stdio: 'inherit' });

const manual = new Map(fs.readFileSync('scripts/manual/pays.txt', 'utf8').trim().split('\n')
  .map(l => { const [id, regime, religions, officielle] = l.split('|'); return [id, { regime, religions, officielle }]; }));
const capitales = JSON.parse(fs.readFileSync('scripts/manual/capitales.json'));
const lieux = JSON.parse(fs.readFileSync('scripts/manual/capitales-lieux.json'));
const fetes = JSON.parse(fs.readFileSync('scripts/manual/fetes.json'));
const histoires = new Map(fs.readFileSync('scripts/manual/histoire.txt', 'utf8').trim().split('\n').map(l => l.split('|')));
const notes = JSON.parse(fs.readFileSync('scripts/manual/notes.json'));
// Wikipédia fait référence : un champ qu'elle ne confirme pas n'est pas affiché.
const references = JSON.parse(fs.readFileSync('scripts/manual/references.json')).pays;
const majuscule = t => t && t[0].toUpperCase() + t.slice(1);
// La religion officielle n'est pas répétée dans la liste des courants.
const BRANCHE = { catholicisme: 'catholique', orthodoxie: 'orthodoxe', luthéranisme: 'protestant', protestantisme: 'protestant' };
const avec = (nom, l) => l?.length ? `${nom} (${l.join(', ')})` : nom;
const part = x => x.part >= .995 ? 'plus de 99\u00a0%' : `${Math.round(x.part * 100)}\u00a0%`;
const chiffre = (texte, x) => x ? `${texte}\u00a0·\u00a0${part(x)}` : texte;
function cultes(r) {
  const officielle = r.officielle, branche = BRANCHE[officielle];
  const famille = branche ? 'christianisme' : officielle;
  const liste = (r.religions ?? []).filter(x => x.nom !== 'autres religions');
  const sienne = liste.find(x => x.nom === famille);
  const statut = officielle ? `Religion officielle : ${branche ? officielle : chiffre(avec(officielle, sienne?.branches), sienne)}` : r.laique ? 'État laïc' : '';
  const autres = liste.flatMap(x => {
    if (x.nom !== famille) return [chiffre(avec(x.nom, x.branches), x)];
    // La religion officielle est déjà chiffrée ; une branche officielle ne l'est pas, on donne alors la famille.
    if (!branche) return [];
    const reste = x.branches.filter(b => b !== branche);
    return [chiffre(reste.length ? avec(x.nom, x.branches) : `${x.nom}, tous courants`, x)];
  });
  return { statut, religions: autres.map(majuscule).join('\n') };
}
// La date de fête n'est gardée que si la liste la donne aussi ; le texte historique, que si son année y figure.
function verifier(id, p) {
  const r = references[id] ?? {}, dates = (r.fetes ?? []).filter(f => f.date === p.fete);
  const annees = p.histoire?.match(/\b\d{4}\b/g) ?? [];
  Object.assign(p, cultes(r));
  p.forme = r.forme && `${r.forme}${r.federal ? ' fédérale' : ''}`;
  if (p.histoire) p.histoire = p.histoire.replace('; Fête nationale et jour de', '; jour de');
  delete p.officielle;
  if (!dates.length) delete p.fete;
  if (!annees.length || !dates.some(f => annees.some(a => f.texte.includes(a)))) delete p.histoire;
}
const systemes = Object.fromEntries(fs.readFileSync('scripts/manual/systemes.txt', 'utf8').split('\n')
  .filter(l => l && !l.startsWith('#')).map(l => l.split('|')));
const pays = {};
const REGIONS = { Africa: 'Afrique', Americas: 'Amériques', Asia: 'Asie', Europe: 'Europe', Oceania: 'Océanie', Antarctic: 'Antarctique' };
fs.rmSync('site/flags', { recursive: true, force: true });
fs.mkdirSync('site/flags', { recursive: true });
for (const c of world) {
  const feat = geo.features.find(f => f.properties.id === c.cca3);
  if (!feat) continue;
  const code = c.cca2.toLowerCase();
  const flag = `node_modules/flag-icons/flags/4x3/${code}.svg`;
  if (fs.existsSync(flag)) fs.copyFileSync(flag, `site/flags/${code}.svg`);
  pays[c.cca3] = {
    nom: c.translations.fra?.common ?? c.name.common, code,
    capitale: capitales[c.cca3] ?? c.capital?.[0] ?? '',
    cap: lieux[c.cca3],
    lat: c.latlng[0], lng: c.latlng[1], superficie: c.area,
    region: REGIONS[c.region] ?? c.region,
    // Le Sahara occidental est inclus dans le Maroc sur cette carte.
    voisins: [...new Set((c.borders ?? []).map(v => v === 'ESH' ? 'MAR' : v))].filter(v => v !== c.cca3 && geo.features.some(f => f.properties.id === v)),
    systeme: systemes[c.cca3],
    note: notes[c.cca3], fete: fetes[c.cca3], histoire: fetes[c.cca3] && histoires.get(c.cca3), onu: c.unMember || undefined, ...manual.get(c.cca3),
  };
}
for (const [id, p] of Object.entries(pays)) verifier(id, p);
appliquer(pays, JSON.parse(fs.readFileSync('scripts/manual/diplomatie.json')).pays);
fs.writeFileSync('site/data/pays.json', JSON.stringify(pays));
fs.writeFileSync('scripts/noms.json', JSON.stringify(world.filter(c => pays[c.cca3]).map(c => ({ cca3: c.cca3,
  name: { common: c.name.common }, translations: { fra: c.translations.fra, spa: c.translations.spa }, demonyms: c.demonyms }))));
for (const f of ['maplibre-gl.js', 'maplibre-gl.css'])
  fs.copyFileSync(`node_modules/maplibre-gl/dist/${f}`, `site/vendor/${f}`);
fs.copyFileSync('node_modules/maplibre-gl/LICENSE.txt', 'site/vendor/LICENSE-maplibre.txt');
fs.copyFileSync('node_modules/flag-icons/LICENSE', 'site/vendor/LICENSE-flag-icons.txt');
const onu = world.filter(c => c.unMember && !pays[c.cca3]).map(c => c.cca3);
const sans = Object.keys(pays).filter(k => world.find(c => c.cca3 === k).unMember && !pays[k].regime);
console.log(Object.keys(pays).length, 'fiches ; membres ONU absents :', onu, '; sans saisie manuelle :', sans);
