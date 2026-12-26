// Relève sur Wikipédia les religions (Pew 2020), la religion officielle ou la laïcité, les fêtes nationales
// et la forme de l'État. À lancer à la main ; le résultat (scripts/manual/references.json) est relu puis versionné.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const world = createRequire(import.meta.url)('world-countries');
const dossier = process.argv[2]; // copies locales éventuelles : <Titre>.txt

const noms = new Map(world.flatMap(c => [c.name.common, c.name.official].map(n => [n?.toLowerCase(), c.cca3])));
Object.entries({ 'ivory coast': 'CIV', "côte d'ivoire": 'CIV', 'congo dr': 'COD', 'dr congo': 'COD', 'democratic republic of the congo': 'COD',
  'republic of the congo': 'COG', 'congo': 'COG', 'the gambia': 'GMB', 'east timor': 'TLS', 'timor-leste': 'TLS', 'czech republic': 'CZE', 'vatican city': 'VAT',
  'cape verde': 'CPV', 'são tomé and príncipe': 'STP', 'sao tome and principe': 'STP', 'the bahamas': 'BHS', 'eswatini': 'SWZ', 'turkey': 'TUR',
  'federated states of micronesia': 'FSM', 'micronesia': 'FSM', 'burma': 'MMR', 'north macedonia': 'MKD', 'holy see': 'VAT', 'georgia (country)': 'GEO',
  'kingdom of denmark': 'DNK', 'kingdom of the netherlands': 'NLD', "people's republic of china": 'CHN' }).forEach(([k, v]) => noms.set(k, v));
const trouver = n => noms.get((n ?? '').replace(/\s*\(.*\)$/, '').trim().toLowerCase()) ?? noms.get((n ?? '').trim().toLowerCase());
const drapeau = l => trouver(l.match(/\{\{flag ?(?:icon|country)?\|([^}|]+)/i)?.[1]);

let file = Promise.resolve();
const page = titre => (file = file.then(() => lirePage(titre)));
async function lirePage(titre) {
  if (dossier && fs.existsSync(`${dossier}/${titre}.txt`)) return fs.readFileSync(`${dossier}/${titre}.txt`, 'utf8');
  await new Promise(suite => setTimeout(suite, 8000));
  const r = await fetch(`https://en.wikipedia.org/w/index.php?title=${titre}&action=raw`, { headers: { 'User-Agent': 'atlas-veille/0.1' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${titre} : HTTP ${r.status}`);
  return r.text();
}
const refs = {};
const fiche = id => (refs[id] ??= {});

// Religions : colonnes Pew 2020 dans l'ordre du tableau ; on ne garde que les courants d'au moins 10 %.
const FAMILLES = ['christianisme', 'islam', 'sans religion', 'hindouisme', 'bouddhisme', 'autres religions', 'judaïsme'];
const pew = (await page('Religions_by_country')).split('2020 Pew Research World Religious Landscape')[1].split('\n|}')[0];
for (const rang of pew.split(/\n\|-/)) {
  const cellules = rang.split('\n').filter(l => l.startsWith('|')).flatMap(l => l.slice(1).split('||')).map(c => c.trim());
  const id = drapeau(rang) ?? trouver(cellules[0]?.replace(/[[\]]/g, '').split('|').pop());
  const n = cellules.slice(1, 9).map(c => Number(c.replace(/<.*|\{\{.*?\}\}|[^\d]/g, '')));
  if (!id || n.length < 8 || !n[7]) continue;
  const l = FAMILLES.map((nom, i) => [nom, n[i] / n[7]]).filter(x => x[1] >= .1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (l.length) fiche(id).religions = l.map(([nom, part]) => ({ nom, part: Math.round(part * 1000) / 1000 }));
}

// Branches : parts de la population lues dans les tableaux par confession.
async function parts(titre) {
  const p = {};
  for (const rang of (await page(titre)).split(/\n\|-/)) {
    const id = drapeau(rang), m = rang.match(/(\d+(?:\.\d+)?)\s*%/);
    if (id && m && p[id] === undefined) p[id] = +m[1] / 100;
  }
  return p;
}
const [catholiques, protestants, orthodoxes] = await Promise.all(['Catholic_Church_by_country', 'Protestantism_by_country', 'Eastern_Orthodoxy_by_country'].map(parts));
const chiites = {};
for (const rang of (await page('Shia_Islam')).split('===Significant populations worldwide===')[1].split('\n|}')[0].split(/\n\|-/)) {
  const id = drapeau(rang), cellule = rang.split('\n').filter(l => l.startsWith('|'))[3];
  const n = cellule?.replace(/\{\{[^}]*\}\}|<.*|align=\w+/g, '').match(/\d+(?:\.\d+)?/g)?.map(Number);
  if (id && n) chiites[id] = (n[0] + (n[1] ?? n[0])) / 200;
}
// Églises orthodoxes orientales (Éthiopie, Érythrée, Arménie), absentes du tableau de l'orthodoxie byzantine.
const ORIENTALES = ['ETH', 'ERI', 'ARM'];
const BOUDDHISMES = { theravada: 'LKA MMR THA LAO KHM', vajrayana: 'BTN MNG', mahayana: 'CHN JPN KOR PRK VNM TWN SGP' };
function branches(id, nom, part) {
  if (nom === 'christianisme') {
    const l = { catholique: catholiques[id], protestant: protestants[id], orthodoxe: ORIENTALES.includes(id) ? part : orthodoxes[id] };
    return Object.entries(l).filter(([, v]) => v >= part * .25).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  if (nom === 'islam') {
    if (id === 'OMN') return ['ibadite', 'sunnite'];
    const r = (chiites[id] ?? 0) / part;
    // La part relevée est tantôt celle de la population, tantôt celle des musulmans : on n'écarte le sunnisme qu'au-delà de 85 %.
    return (chiites[id] ?? 0) >= .85 ? ['chiite'] : r > .5 ? ['chiite', 'sunnite'] : r >= .1 ? ['sunnite', 'chiite'] : ['sunnite'];
  }
  if (nom === 'bouddhisme') return Object.entries(BOUDDHISMES).filter(([, l]) => l.split(' ').includes(id)).map(x => x[0]);
  return [];
}
for (const [id, r] of Object.entries(refs)) for (const x of r.religions ?? []) x.branches = branches(id, x.nom, x.part);

// Religion officielle : seules les rubriques qui l'affirment, pas les « statuts particuliers ».
const officielle = {};
let culte = null, retenu = false;
for (const l of (await page('State_religion')).split('==Current states with a state religion==')[1].split('==Current state-sanctioned')[0].split('\n')) {
  const h = l.match(/^(=+)\s*(.*?)\s*=+$/);
  if (h) {
    if (h[1].length === 3) culte = { Buddhism: 'bouddhisme', Christianity: 'christianisme', Islam: 'islam' }[h[2]] ?? null;
    if (/Catholicism/.test(h[2])) culte = 'catholicisme';
    if (/Orthodoxy/.test(h[2])) culte = 'orthodoxie';
    if (/Lutheranism/.test(h[2])) culte = 'luthéranisme';
    if (/Calvinism|Anglicanism|Commonwealth/.test(h[2])) culte = 'protestantisme';
    retenu = !/Other\/mixed/.test(h[2]);
  } else if (/not recognized as a state religion|without establishing|holds special status/i.test(l)) retenu = false;
  else if (/(recognize|established as an? (state|official))/i.test(l) && !l.startsWith('*')) retenu = true;
  else if (culte && retenu && /^\*[^*]/.test(l) && drapeau(l)) officielle[drapeau(l)] = culte;
}
delete officielle.BTN; // « héritage spirituel » : pas une religion d'État
delete officielle.LKA; // « place prééminente » : pas une religion d'État

const laics = new Set((await page('Secular_state')).split('==List of secular states by continent==')[1].split('==Formerly secular')[0]
  .split('\n').filter(l => /^\*\s*\{\{flag/i.test(l)).map(drapeau).filter(Boolean));
for (const c of world) {
  const id = c.cca3;
  if (officielle[id] && !laics.has(id)) fiche(id).officielle = officielle[id];
  else if (laics.has(id) && !officielle[id]) fiche(id).laique = true;
}

// Fêtes nationales : toutes les dates listées, avec leur explication (sert à vérifier l'année).
let courant = null, reste = 0;
for (const rang of (await page('National_day')).split('==List of national days==')[1].split('==Gallery==')[0].split(/\n\|-/)) {
  const nom = rang.match(/\{\{flag(?:country)?\|([^}|]+)[^\n]*?\}\}\s*(\([^|\n]*)?\|\|/i);
  if (rang.match(/\{\{flag/i)) { courant = nom && !nom[2] ? trouver(nom[1]) : null; reste = +(rang.match(/rowspan="?(\d+)/)?.[1] ?? 1); }
  if (!courant || reste-- <= 0) continue;
  const d = rang.match(/data-sort-value="(\d\d)\/(\d\d)"/);
  if (d) (fiche(courant).fetes ??= []).push({ date: `${d[1]}-${d[2]}`, texte: rang.slice(d.index).replace(/data-sort-value="[^"]*"/g, '') });
}

// Forme de l'État.
const rubriques = [];
for (const l of (await page('List_of_countries_by_system_of_government')).split('==Systems of internal structure==')[0].split('\n')) {
  const h = l.match(/^=+\s*(.*?)\s*=+$/);
  if (h) {
    // Une sous-rubrique hérite de la forme de la rubrique qui la contient.
    const niveau = l.match(/^=+/)[0].length;
    rubriques.length = niveau;
    rubriques[niveau - 1] = /monarch/i.test(h[1]) ? 'Monarchie' : /republic/i.test(h[1]) ? 'République' : undefined;
    continue;
  }
  const forme = rubriques.findLast(Boolean);
  if (forme && /^\*/.test(l) && drapeau(l)) fiche(drapeau(l)).forme = forme;
}
for (const c of world) if (/\bRepublic\b/.test(c.name.official)) fiche(c.cca3).forme ??= 'République';

const federations = (await page('List_of_countries_by_system_of_government')).split('===Federation===')[1].split('\n==')[0];
for (const l of federations.split('\n')) if (/^\*/.test(l) && drapeau(l)) fiche(drapeau(l)).federal = true;

fs.writeFileSync('scripts/manual/references.json', JSON.stringify({ releve: new Date().toISOString().slice(0, 10), pays: refs }, null, 1) + '\n');
const compte = k => Object.values(refs).filter(r => r[k]).length;
console.log(['religions', 'officielle', 'laique', 'fetes', 'forme'].map(k => `${k} ${compte(k)}`).join(' · '));
