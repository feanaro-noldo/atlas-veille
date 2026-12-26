// Zones du calque « Domination française » qui ne couvrent qu'une partie d'un pays. À la main :
// node scripts/empire-zones.mjs <ne_10m_admin_1_states_provinces.geojson> (Natural Earth).
// Les régions actuelles ne font qu'approcher les limites d'époque, et la fiche le dit.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const REGIONS = {
  USA: ['Louisiana', 'Arkansas', 'Missouri', 'Iowa', 'Oklahoma', 'Kansas', 'Nebraska', 'South Dakota'],
  CAN: ['Québec'],
  DEU: ['Rheinland-Pfalz', 'Saarland'],
  CHE: ['Genève', 'Jura'],
};
const COMPTOIRS = { IND: [[79.83, 11.93], [79.84, 10.92], [75.54, 11.70], [82.21, 16.73], [88.37, 22.87]], CHN: [[110.36, 21.20]] };
const geo = JSON.parse(fs.readFileSync(process.argv[2]));
const tmp = 'node_modules/.cache-zones.geojson', sortie = 'site/data/empire-zones.geojson';
fs.writeFileSync(tmp, JSON.stringify({ type: 'FeatureCollection', features: geo.features
  .filter(f => REGIONS[f.properties.adm0_a3]?.includes(f.properties.name))
  .map(f => ({ type: 'Feature', properties: { id: f.properties.adm0_a3 }, geometry: f.geometry })) }));
execFileSync('npx', ['mapshaper', tmp, '-simplify', '6%', 'keep-shapes', '-o', 'precision=0.01', 'force', sortie]);
const zones = JSON.parse(fs.readFileSync(sortie));
for (const [id, points] of Object.entries(COMPTOIRS))
  zones.features.push(...points.map(coordinates => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates } })));
fs.writeFileSync(sortie, JSON.stringify(zones));
console.log(zones.features.length, 'zones');
