// Données qui changent : population et PIB (Banque mondiale), dirigeants (Wikidata).
import fs from 'node:fs';
const UA = { 'User-Agent': 'atlas-veille/0.1', Accept: 'application/json' };
const pays = JSON.parse(fs.readFileSync('site/data/pays.json'));
const out = 'site/data/dynamique.json';
const data = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : { pays: {} };
const get = async url => {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${new URL(url).host}`);
  return r.json();
};
const fiche = id => (data.pays[id] ??= {});

async function banqueMondiale(indicateur, cle) {
  const [, lignes] = await get(`https://api.worldbank.org/v2/country/all/indicator/${indicateur}?format=json&mrnev=1&per_page=400`);
  for (const l of lignes) {
    const id = l.countryiso3code === 'XKX' ? 'UNK' : l.countryiso3code;
    if (pays[id] && l.value != null) fiche(id)[cle] = { v: l.value, an: l.date };
  }
}

async function wikidata() {
  // ?role : chef d'État (P35), chef de gouvernement (P6) ; fonction via P1906 et P1313.
  const q = `SELECT ?iso ?role ?nomLabel ?fonctionLabel WHERE {
    ?c wdt:P298 ?iso . FILTER NOT EXISTS { ?c wdt:P576 ?fin }
    { ?c wdt:P35 ?nom . BIND("etat" AS ?role) OPTIONAL { ?c wdt:P1906 ?fonction } }
    UNION { ?c wdt:P6 ?nom . BIND("gouvernement" AS ?role) OPTIONAL { ?c wdt:P1313 ?fonction } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". } }`;
  const res = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q));
  const vus = {};
  for (const b of res.results.bindings) {
    const id = b.iso.value === 'XKX' ? 'UNK' : b.iso.value;
    if (!pays[id]) continue;
    const r = ((vus[id] ??= {})[b.role.value] ??= { noms: new Set(), fonctions: new Set() });
    r.noms.add(b.nomLabel.value);
    if (b.fonctionLabel) r.fonctions.add(b.fonctionLabel.value);
  }
  for (const [id, roles] of Object.entries(vus))
    for (const [role, r] of Object.entries(roles))
      fiche(id)[role] = { nom: [...r.noms].join(', '), fonction: [...r.fonctions].join(', ') };
}

let echecs = 0;
for (const tache of [
  () => banqueMondiale('SP.POP.TOTL', 'population'),
  () => banqueMondiale('NY.GDP.MKTP.CD', 'pib'),
  wikidata,
]) {
  try { await tache(); } catch (e) { echecs++; console.error(e.message); }
}
if (echecs < 3) {
  data.maj = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(out, JSON.stringify(data));
}
console.log(`${Object.keys(data.pays).length} fiches enrichies, ${echecs} source(s) en échec`);
process.exitCode = echecs ? 1 : 0;
