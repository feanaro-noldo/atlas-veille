// Zones du calque « Domination française » qui ne couvrent qu'une partie d'un pays. À la main, avec Natural Earth :
// node scripts/empire-zones.mjs <ne_10m_admin_1_states_provinces.geojson> <ne_10m_rivers_lake_centerlines.geojson>
// Le Rhin et le Mississippi sont les vrais tracés ; la limite ouest de la Louisiane (ligne de partage des eaux,
// puis Arkansas) est tracée à main levée. Les contours restent approximatifs, et la légende le dit.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [regions, fleuves] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f)).features);
const etats = (pays, noms) => regions.filter(f => f.properties.adm0_a3 === pays && (!noms || noms.includes(f.properties.name)));
// Les tronçons d'un fleuve, mis bout à bout du sud au nord.
const cours = (noms, garde) => fleuves.filter(f => noms.includes(f.properties.name) && f.properties.featurecla === 'River')
  .flatMap(f => f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).filter(l => l.some(garde))
  .map(l => l[0][1] > l.at(-1)[1] ? [...l].reverse() : l).sort((a, b) => a[0][1] - b[0][1]).flat();
const polygone = anneau => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...anneau, anneau[0]]] } });
const ecrire = (nom, features) => { const f = `node_modules/.cache-${nom}.geojson`; fs.writeFileSync(f, JSON.stringify({ type: 'FeatureCollection', features })); return f; };
const mapshaper = (...args) => execFileSync('npx', ['mapshaper', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
function decouper(id, sources, masque) {
  const sortie = `node_modules/.cache-${id}-clip.geojson`;
  mapshaper(ecrire(id, sources), ...(masque ? ['-clip', ecrire(`${id}-masque`, [masque])] : []), '-dissolve', '-simplify', '8%', 'keep-shapes',
    '-o', 'precision=0.01', 'force', 'geojson-type=FeatureCollection', sortie);
  const r = JSON.parse(fs.readFileSync(sortie));
  return (r.features ?? r.geometries.map(geometry => ({ geometry }))).map(f => ({ type: 'Feature', properties: { id }, geometry: f.geometry }));
}

// Rive gauche du Rhin : tout ce qui, en Allemagne, est à l'ouest du fleuve.
const rhin = cours(['Rhin', 'Rhine'], () => true).filter(p => p[0] > 5.9);
const rive = polygone([[3, 47.4], [rhin[0][0], 47.4], ...rhin, [rhin.at(-1)[0], 52], [3, 52]]);
// Louisiane de 1803 : à l'ouest du Mississippi.
const miss = cours(['Mississippi'], () => true);
const louisiane = polygone([...miss, [-95.2, 49.1], [-113.9, 49.1], [-112.4, 46.9], [-113, 45.6], [-111.1, 44.5], [-109.8, 43.4],
  [-107.5, 42.2], [-106.7, 40.5], [-105.9, 39.6], [-106.3, 38.5], [-100, 37.7], [-100, 34.6], [-94.1, 33.5], [-94.1, 29.5], [-89.2, 28.8]]);

const features = [
  ...decouper('DEU', etats('DEU'), rive),
  ...decouper('USA', etats('USA', ['Arkansas', 'Missouri', 'Iowa', 'Oklahoma', 'Kansas', 'Nebraska', 'South Dakota', 'North Dakota', 'Montana', 'Wyoming', 'Colorado', 'Minnesota', 'Louisiana']), louisiane),
  // La Nouvelle-Orléans, à l'est du fleuve, faisait partie de la vente.
  ...decouper('USA', etats('USA', ['Louisiana'])),
  // Nouvelle-France : la vallée du Saint-Laurent et l'Acadie.
  ...decouper('CAN', etats('CAN', ['Québec', 'New Brunswick', 'Nova Scotia', 'Prince Edward Island'])),
  ...decouper('CHE', etats('CHE', ['Genève', 'Jura'])),
];
const COMPTOIRS = { IND: [[79.83, 11.93], [79.83, 10.93], [75.54, 11.70], [82.22, 16.73], [88.37, 22.87]], CHN: [[110.40, 21.20]] };
for (const [id, points] of Object.entries(COMPTOIRS))
  features.push(...points.map(coordinates => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates } })));
fs.writeFileSync('site/data/empire-zones.geojson', JSON.stringify({ type: 'FeatureCollection', features }));
console.log(features.length, 'zones');
