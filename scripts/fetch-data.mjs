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
  // Chef d'État (P35) et chef de gouvernement (P6) : mandats non terminés ;
  // le rang « préféré » l'emporte, sinon le mandat commencé le plus récemment.
  // Deux requêtes courtes : une seule dépasse le temps permis par Wikidata.
  const lignes = [];
  for (const [role, mandat, fonction] of [['etat', 'P35', 'P1906'], ['gouvernement', 'P6', 'P1313']]) {
    const q = `SELECT ?iso ?nom ?nomLabel ?fonctionLabel ?rang ?debut WHERE {
      ?c wdt:P298 ?iso ; p:${mandat} ?m . ?m ps:${mandat} ?nom ; wikibase:rank ?rang .
      FILTER(?rang != wikibase:DeprecatedRank)
      FILTER NOT EXISTS { ?c wdt:P576 ?dissous }
      FILTER NOT EXISTS { ?m pq:P582 ?fin . FILTER(?fin <= NOW()) }
      OPTIONAL { ?m pq:P580 ?debut }
      OPTIONAL { ?c wdt:${fonction} ?fonction }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`;
    const res = await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q));
    lignes.push(...res.results.bindings.map(b => ({ ...b, role: { value: role } })));
  }
  const vus = {};
  for (const b of lignes) {
    const id = b.iso.value === 'XKX' ? 'UNK' : b.iso.value;
    if (!pays[id]) continue;
    ((vus[id] ??= {})[b.role.value] ??= []).push({ qid: b.nom.value.split('/').pop(), nom: b.nomLabel.value, fonction: b.fonctionLabel?.value,
      prefere: b.rang.value.endsWith('PreferredRank'), debut: b.debut?.value ?? '' });
  }
  for (const id of Object.keys(pays)) {
    if (data.pays[id]) { delete data.pays[id].etat; delete data.pays[id].gouvernement; }
    for (const [role, tous] of Object.entries(vus[id] ?? {})) {
      let l = tous.filter(x => x.prefere);
      if (!l.length) {
        const dernier = tous.map(x => x.debut).sort().at(-1);
        l = tous.filter(x => x.debut === dernier);
      }
      const uniques = k => [...new Set(l.map(x => x[k]).filter(Boolean))].join(', ');
      fiche(id)[role] = { nom: uniques('nom'), fonction: uniques('fonction'), qid: l.length === 1 ? l[0].qid : undefined };
    }
  }
  await partisEtParlements();
  // Corrections manuelles, prioritaires sur Wikidata.
  const corrections = JSON.parse(fs.readFileSync('scripts/manual/dirigeants.json'));
  for (const [id, roles] of Object.entries(corrections)) Object.assign(fiche(id), roles);
}

// Parti actuel des dirigeants et nom du Parlement. La majorité n'est pas connue de façon fiable.
async function partisEtParlements() {
  const sparql = q => get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)).then(r => r.results.bindings);
  const chefs = Object.values(data.pays).flatMap(f => [f.etat, f.gouvernement]).filter(x => x?.qid);
  const partis = {};
  for (const b of await sparql(`SELECT ?n ?pLabel WHERE { VALUES ?n { ${[...new Set(chefs.map(x => 'wd:' + x.qid))].join(' ')} }
      ?n p:P102 ?m . ?m ps:P102 ?p . FILTER NOT EXISTS { ?m pq:P582 ?fin }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`))
    (partis[b.n.value.split('/').pop()] ??= new Set()).add(b.pLabel.value);
  // Plusieurs partis sans date de fin : on n'affiche rien plutôt que de choisir.
  for (const x of chefs) if (partis[x.qid]?.size === 1) x.parti = [...partis[x.qid]][0];
  const parlements = {};
  for (const b of await sparql(`SELECT ?iso ?pLabel WHERE { ?c wdt:P298 ?iso ; wdt:P194 ?p . FILTER NOT EXISTS { ?p wdt:P576 ?fin }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`))
    if (pays[b.iso.value]) (parlements[b.iso.value] ??= new Set()).add(b.pLabel.value);
  for (const [id, l] of Object.entries(parlements)) if (l.size <= 3) fiche(id).parlement = [...l].join(', ');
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
