// Relève la capitale et la fête nationale sur les fiches pays de France Diplomatie.
// À lancer à la main ; le résultat (scripts/manual/diplomatie.json) est relu puis versionné.
import fs from 'node:fs';
const DIPLO = 'https://www.diplomatie.gouv.fr', UA = { 'User-Agent': 'atlas-veille/0.1' };
const dossier = process.argv[2]; // copies locales éventuelles : <CODE>.html et adresses.json
const pays = JSON.parse(fs.readFileSync('site/data/pays.json'));
const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const get = async u => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`); return r.text(); };
const AUTRES = { 'republique democratique du congo': 'COD', 'republique du congo': 'COG', congo: 'COG', 'coree du nord': 'PRK', 'coree du sud': 'KOR',
  'etats unis': 'USA', birmanie: 'MMR', 'republique centrafricaine': 'CAF', centrafrique: 'CAF', 'cap vert': 'CPV', kirghizstan: 'KGZ', maurice: 'MUS',
  eswatini: 'SWZ', 'etats federes de micronesie': 'FSM', 'republique tcheque': 'CZE', suriname: 'SUR', 'vatican saint siege': 'VAT', vietnam: 'VNM',
  'guinee bissao': 'GNB', 'iles fidji': 'FJI', palaos: 'PLW' };

let adresses = {};
if (dossier) adresses = JSON.parse(fs.readFileSync(`${dossier}/adresses.json`));
const codes = new Map([...Object.entries(pays).map(([id, p]) => [simple(p.nom), id]), ...Object.entries(AUTRES)]);
for (const n of [1, 2])
  for (const [, url, slug] of (await get(`${DIPLO}/sitemap.xml?page=${n}`)).matchAll(/<loc>([^<]*\/fr\/information-par-pays\/([^/<]+)\/presentation-[^/<]+)<\/loc>/g)) {
    const id = codes.get(simple(slug));
    if (id) adresses[id] ??= url;
  }

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const out = {};
for (const [id, url] of Object.entries(adresses).sort()) {
  let page;
  if (dossier && fs.existsSync(`${dossier}/${id}.html`)) page = fs.readFileSync(`${dossier}/${id}.html`, 'utf8');
  else { try { page = await get(url); } catch (e) { console.error(e.message); continue; } await new Promise(s => setTimeout(s, 700)); }
  const lignes = page.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|li|h\d|div)>|<br[^>]*>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;| /g, ' ').replace(/&#0?39;|&rsquo;/g, '’').replace(/&amp;/g, '&').split('\n').map(l => l.trim()).filter(Boolean);
  const champ = re => { const i = lignes.findIndex(l => re.test(l)); if (i < 0) return ''; const reste = lignes[i].replace(re, '').trim(); return reste || lignes[i + 1] || ''; };
  const capitale = champ(/^Capitale\s*:/i), fete = champ(/^Fêtes? nationales?\s*:/i);
  // Toutes les dates citées, au format MM-JJ.
  const jours = [...fete.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().matchAll(/(\d{1,2})\s*(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/g)]
    .map(([, j, m]) => `${String(MOIS.indexOf(m) + 1).padStart(2, '0')}-${j.padStart(2, '0')}`);
  if (capitale || fete) out[id] = { url, ...capitale && { capitale }, ...fete && { fete }, ...jours.length && { jours } };
}
fs.writeFileSync('scripts/manual/diplomatie.json', JSON.stringify({ releve: new Date().toISOString().slice(0, 10), pays: out }, null, 1) + '\n');
console.log(`${Object.keys(out).length} fiches, ${Object.values(out).filter(x => x.jours).length} avec une date de fête`);
