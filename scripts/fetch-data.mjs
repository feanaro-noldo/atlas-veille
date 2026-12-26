// Données qui changent : population et PIB (Banque mondiale), dirigeants (Wikipédia),
// noms français, partis et Parlements (Wikidata).
import fs from 'node:fs';
import { lireTableau, titreFr } from './dirigeants-lib.mjs';
import { execFileSync } from 'node:child_process';
import { lireOnu, lireDiplomatie, recouperDirigeant, memePersonne, lireElections, partiEncadre, vainqueur } from './onu-lib.mjs';
import { lireSdmx, recouper, lireEurostat, dette } from './eco-lib.mjs';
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
    // Une inflation ou un chômage de plus de deux ans ne renseigne plus : on ne les affiche pas.
    const perime = ['inflation', 'chomage'].includes(cle) && +l.date < new Date().getFullYear() - 2;
    if (pays[id] && perime) delete data.pays[id]?.[cle];
    else if (pays[id] && l.value != null) fiche(id)[cle] = { v: l.value, an: l.date };
  }
}

const sparql = q => get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q)).then(r => r.results.bindings);

async function dirigeants() {
  const url = 'https://en.wikipedia.org/w/index.php?title=List_of_current_heads_of_state_and_government&action=raw';
  const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en.wikipedia.org`);
  const table = lireTableau(await r.text(), JSON.parse(fs.readFileSync('scripts/noms.json')));
  // Un tableau presque vide signale un changement de format : on garde les données précédentes.
  if (Object.keys(table).length < 180) throw new Error(`Wikipédia : ${Object.keys(table).length} pays seulement`);
  const pages = [...new Set(Object.values(table).flatMap(x => Object.values(x).flat()).map(x => x.page).filter(Boolean))];
  const fiches = {};
  try {
    for (let i = 0; i < pages.length; i += 80) {
      const valeurs = pages.slice(i, i + 80).map(t => `${JSON.stringify(t[0].toUpperCase() + t.slice(1).replace(/_/g, ' '))}@en`).join(' ');
      for (const b of await sparql(`SELECT ?t ?n ?nLabel WHERE { VALUES ?t { ${valeurs} }
          ?a schema:name ?t ; schema:isPartOf <https://en.wikipedia.org/> ; schema:about ?n .
          SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`))
        fiches[b.t.value] = { qid: b.n.value.split('/').pop(), nom: b.nLabel.value };
    }
  } catch (e) { console.error('Noms français indisponibles :', e.message); }
  for (const id of Object.keys(pays)) {
    const f = fiche(id);
    // Un pays absent du tableau n'affiche aucun dirigeant plutôt qu'un nom périmé.
    if (!table[id]) { if (pays[id].onu && !['BIH', 'CHE', 'SMR'].includes(id)) console.error('Absent du tableau :', id); delete f.etat; delete f.gouvernement; continue; }
    delete f.etat;
    delete f.gouvernement;
    for (const [role, liste] of Object.entries(table[id])) {
      const trouves = liste.map(x => ({ ...x, ...fiches[x.page && x.page[0].toUpperCase() + x.page.slice(1).replace(/_/g, ' ')] }));
      f[role] = { nom: trouves.map(x => x.nom).join(', '), fonction: titreFr(liste[0].fonction),
        qid: trouves.length === 1 ? trouves[0].qid : undefined };
    }
  }
}

// Parti actuel des dirigeants.
async function partisEtDates() {
  const chefs = Object.values(data.pays).flatMap(f => [f.etat, f.gouvernement]).filter(x => x?.qid);
  const partis = {};
  for (const b of await sparql(`SELECT ?n ?pLabel ?rang WHERE { VALUES ?n { ${[...new Set(chefs.map(x => 'wd:' + x.qid))].join(' ')} }
      ?n p:P102 ?m . ?m ps:P102 ?p ; wikibase:rank ?rang . FILTER NOT EXISTS { ?m pq:P582 ?fin }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`)) {
    const l = partis[b.n.value.split('/').pop()] ??= { tous: new Set(), preferes: new Set() };
    l.tous.add(b.pLabel.value);
    if (b.rang.value.endsWith('PreferredRank')) l.preferes.add(b.pLabel.value);
  }
  // Plusieurs partis : seul celui que Wikidata met en avant est retenu ; sinon l'encadré de Wikipédia tranche.
  for (const x of chefs) {
    const l = partis[x.qid], choix = l?.preferes.size === 1 ? l.preferes : l?.tous;
    delete x.parti;
    // Le Parti coopératif britannique ne s'ajoute qu'en double appartenance avec les travaillistes.
    const noms = [...choix ?? []].filter((p, _, t) => t.length === 1 || p !== 'Parti coopératif');
    if (noms.length === 1) x.parti = noms[0];
  }
  await prisesDeFonctions();
}

// Depuis quand chaque dirigeant est au pouvoir : ses mandats à la tête de l'État ou du gouvernement, mis bout à bout.
async function prisesDeFonctions() {
  const roles = Object.entries(data.pays).flatMap(([id, f]) => [f.etat, f.gouvernement].filter(x => x?.qid).map(x => [id, x]));
  const paires = [...new Set(roles.map(([id, x]) => `("${id}" wd:${x.qid})`))], mandats = {};
  for (let i = 0; i < paires.length; i += 100)
    for (const b of await sparql(`SELECT ?iso ?n ?d ?f WHERE { VALUES (?iso ?n) { ${paires.slice(i, i + 100).join(' ')} } ?c wdt:P298 ?iso .
        { ?c wdt:P1906|wdt:P1313 ?poste . ?n p:P39 ?s . ?s ps:P39 ?poste . } UNION { ?c p:P35 ?s . ?s ps:P35 ?n . } UNION { ?c p:P6 ?s . ?s ps:P6 ?n . }
        ?s pq:P580 ?d . OPTIONAL { ?s pq:P582 ?f } }`))
      (mandats[`${b.iso.value} ${b.n.value.split('/').pop()}`] ??= []).push([b.d.value.slice(0, 10), b.f?.value.slice(0, 10) ?? '9999']);
  for (const [id, x] of roles) {
    let debut, fin;
    for (const [d, f] of (mandats[`${id} ${x.qid}`] ?? []).sort()) {
      // Plus de trois mois sans mandat : le pouvoir a été quitté, le compte repart.
      if (!fin || (fin !== '9999' && (Date.parse(d) - Date.parse(fin)) / 864e5 > 90)) debut = d;
      if (!fin || f > fin) fin = f;
    }
    // Sans mandat en cours, la date n'est pas sûre : on n'affiche rien.
    if (fin === '9999') x.depuis = debut.slice(0, 4); else delete x.depuis;
  }
  for (const f of Object.values(data.pays)) delete f.parlement;
}

// La dernière présidentielle, pour les chefs d'État ou de gouvernement qui portent le titre de président.
// Une personnalité n'est dite élue que si l'article de l'élection, ou à défaut Wikidata, la désigne gagnante.
const pause = () => new Promise(suite => setTimeout(suite, 2000));
async function encadres(titres) {
  const textes = {};
  for (let i = 0; i < titres.length; i += 50) {
    const lot = titres.slice(i, i + 50);
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=' + encodeURIComponent(lot.join('|'));
    let suite = '';
    do {
      const r = await fetch(url + suite, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} en.wikipedia.org`);
      const j = await r.json();
      const origine = Object.fromEntries([...(j.query.normalized ?? []), ...(j.query.redirects ?? [])].map(x => [x.to, x.from]));
      for (const p of j.query.pages) if (p.revisions) textes[origine[p.title] ?? p.title] = p.revisions[0].slots.main.content;
      suite = j.continue ? '&' + new URLSearchParams(j.continue) : '';
      await pause();
    } while (suite);
  }
  return textes;
}

async function elections() {
  const url = 'https://en.wikipedia.org/w/index.php?title=List_of_next_general_elections&action=raw';
  const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en.wikipedia.org`);
  const articles = {};
  const dates = lireElections(await r.text(), JSON.parse(fs.readFileSync('scripts/noms.json')), new Date(), articles);
  if (Object.keys(dates).length < 80) throw new Error(`Élections : ${Object.keys(dates).length} pays seulement`);

  const chefs = Object.entries(data.pays).flatMap(([id, f]) => [f.etat, f.gouvernement]
    .filter(x => x && /président/i.test(x.fonction ?? '') && !/ministre|gouvernement|conseil/i.test(x.fonction)).map(x => [id, x]));
  // Wikidata date la prise de fonctions du président irakien de 2022 : elle est de 2026.
  for (const [id, x] of chefs) if (id === 'IRQ' && /Amidi/.test(x.nom)) x.depuis = '2026';
  const qids = [...new Set(chefs.map(c => c[1].qid).filter(Boolean))].map(q => 'wd:' + q).join(' ');
  const titres = {}, gagnees = {};
  for (const b of await sparql(`SELECT ?n ?t WHERE { VALUES ?n { ${qids} } ?a schema:about ?n ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . }`))
    titres[b.n.value.split('/').pop()] = b.t.value;
  for (const b of await sparql(`SELECT ?n ?date ?eLabel WHERE { VALUES ?n { ${qids} } ?e wdt:P991|wdt:P1346 ?n ; wdt:P585 ?date . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`)) {
    const q = b.n.value.split('/').pop(), jour = b.date.value;
    if (/presiden/i.test(b.eLabel.value) && jour < new Date().toISOString() && !(gagnees[q] > jour)) gagnees[q] = jour;
  }
  const textes = await encadres([...new Set(chefs.map(c => articles[c[0]]).filter(Boolean))]);

  const nus = t => t.replace(/[_\s]+/g, ' ').replace(/ \(.*\)$/, '').toLowerCase();
  for (const f of Object.values(data.pays)) for (const x of [f.etat, f.gouvernement]) if (x) delete x.elu;
  const bilan = [], aLaMain = JSON.parse(fs.readFileSync('scripts/manual/elections.json'));
  for (const [id, x] of chefs) {
    const noms = vainqueur(textes[articles[id]] ?? '');
    if (noms.some(n => (titres[x.qid] && nus(n) === nus(titres[x.qid])) || memePersonne(n, x.nom))) x.elu = dates[id].slice(0, 4);
    const connue = gagnees[x.qid]?.slice(0, 4);
    if (connue && !(x.elu >= connue)) x.elu = connue;
    // Un vote antérieur de plus d'un an à la prise de fonctions n'est pas celui qui l'a porté au pouvoir.
    if (+x.elu < +x.depuis - 1) delete x.elu;
    if (aLaMain[id]?.nom === x.nom) x.elu = aLaMain[id].annee;
    bilan.push(`${id} ${x.nom} : ${x.elu ? `élection ${x.elu}` : `au pouvoir ${x.depuis ?? '?'}`}${x.elu || !noms.length ? '' : ` (vainqueur cité : ${noms[0]}, ${dates[id].slice(0, 4)})`}`);
  }
  console.log(bilan.join('\n'));
}

// Les trous sont comblés par l'encadré de la biographie Wikipédia du dirigeant.
async function partisWikipedia() {
  const manquants = Object.values(data.pays).flatMap(f => [f.etat, f.gouvernement]).filter(x => x?.qid && !x.parti
    && !/^(roi|reine|prince|princesse|coprince|sultan|émir|empereur|grand-duc|pape)/i.test(x.fonction ?? ''));
  const qids = [...new Set(manquants.map(x => 'wd:' + x.qid))];
  const titres = {};
  for (const b of await sparql(`SELECT ?n ?t WHERE { VALUES ?n { ${qids.join(' ')} } ?a schema:about ?n ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . }`))
    titres[b.t.value] = b.n.value.split('/').pop();
  const liste = Object.keys(titres), trouves = {};
  for (let i = 0; i < liste.length; i += 50) {
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=' + encodeURIComponent(liste.slice(i, i + 50).join('|'));
    const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} en.wikipedia.org`);
    for (const p of (await r.json()).query.pages) {
      const parti = p.revisions && partiEncadre(p.revisions[0].slots.main.content);
      if (parti) trouves[titres[p.title]] = parti;
    }
    await new Promise(suite => setTimeout(suite, 2000));
  }
  // Les articles sans titre français sur Wikidata sont traduits ici.
  const noms = { Independent: 'indépendant' }, francais = { 'Civic Coalition': 'Coalition civique' };
  const articles = [...new Set(Object.values(trouves))].filter(t => !noms[t]);
  if (articles.length) for (const b of await sparql(`SELECT ?t ?pLabel WHERE { VALUES ?t { ${articles.map(t => `${JSON.stringify(t[0].toUpperCase() + t.slice(1).replace(/_/g, ' '))}@en`).join(' ')} }
      ?a schema:name ?t ; schema:isPartOf <https://en.wikipedia.org/> ; schema:about ?p . SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,mul,en". } }`))
    noms[b.t.value] = b.pLabel.value;
  let n = 0;
  for (const x of manquants) {
    const t = trouves[x.qid], nom = t && (noms[t] ?? noms[t[0].toUpperCase() + t.slice(1).replace(/_/g, ' ')]);
    if (nom) { x.parti = francais[nom] ?? nom; n++; }
  }
  console.log(`Partis complétés par Wikipédia : ${n} sur ${manquants.length}`);
  console.log(`Sans parti connu : ${manquants.filter(x => !x.parti).map(x => x.nom).join(' | ')}`);
  const connus = JSON.parse(fs.readFileSync('site/data/partis.json'));
  const sans = new Set(Object.values(data.pays).flatMap(f => [f.etat?.parti, f.gouvernement?.parti]).filter(p => p && p !== 'indépendant' && !connus[p]));
  console.log(`Partis sans orientation : ${[...sans].join(' | ')}`);
}

// Sources officielles : la liste du Protocole de l'ONU, puis les fiches de France Diplomatie pour départager.
const ONU = 'https://www.un.org/dgacm/sites/www.un.org.dgacm/files/Documents_Protocol/hspmfmlist.pdf';
const DIPLO = 'https://www.diplomatie.gouv.fr';
async function page(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${new URL(url).host}`);
  return Buffer.from(await r.arrayBuffer());
}
const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
// Adresses de France Diplomatie dont le nom diffère du nôtre.
const FICHES = { 'republique democratique du congo': 'COD', 'republique du congo': 'COG', 'congo': 'COG', 'coree du nord': 'PRK', 'coree du sud': 'KOR', 'etats unis': 'USA', 'birmanie': 'MMR', 'republique centrafricaine': 'CAF', 'centrafrique': 'CAF' };
async function fichesDiplomatie() {
  const codes = new Map(Object.entries(pays).map(([id, p]) => [simple(p.nom), id]));
  for (const [k, v] of Object.entries(FICHES)) codes.set(k, v);
  const adresses = {};
  for (const n of [1, 2])
    for (const [, url, slug] of String(await page(`${DIPLO}/sitemap.xml?page=${n}`)).matchAll(/<loc>([^<]*\/fr\/information-par-pays\/([^/<]+)\/presentation-[^/<]+)<\/loc>/g)) {
      const id = codes.get(simple(slug));
      if (id) adresses[id] = url;
    }
  return adresses;
}
async function officiel() {
  fs.mkdirSync('node_modules', { recursive: true });
  fs.writeFileSync('node_modules/.onu.pdf', await page(ONU));
  const onu = lireOnu(execFileSync('pdftotext', ['-bbox-layout', 'node_modules/.onu.pdf', '-'], { maxBuffer: 1 << 27 }).toString(), JSON.parse(fs.readFileSync('scripts/noms.json')));
  if (Object.keys(onu.pays).length < 185) throw new Error(`ONU : ${Object.keys(onu.pays).length} pays seulement`);
  let adresses = {};
  try { adresses = await fichesDiplomatie(); } catch (e) { console.error(`France Diplomatie : ${e.message}`); }
  const bilan = {}, roles = ['etat', 'gouvernement'];
  for (const [id, o] of Object.entries(onu.pays)) {
    const f = data.pays[id];
    if (!f) continue;
    // Pas de chef du gouvernement distinct dans la liste : le chef de l'État en tient lieu.
    if (!o.gouvernement.noms.length && f.gouvernement && f.gouvernement.nom === f.etat?.nom) o.gouvernement = o.etat;
    let diplo;
    // La fiche française n'est lue que s'il y a un désaccord ou un silence de l'ONU.
    if (adresses[id] && roles.some(r => f[r] && !recouperDirigeant(f[r], o[r], '').conf)) {
      try { diplo = lireDiplomatie(String(await page(adresses[id]))); } catch (e) { console.error(`${id} : ${e.message}`); }
      await new Promise(suite => setTimeout(suite, 1000));
    }
    for (const r of roles) {
      const x = recouperDirigeant(f[r], o[r], diplo?.[r]);
      if (!x) continue;
      const etat = x.onu ? 'indécis' : x.conf ?? 'sans avis';
      bilan[etat] = (bilan[etat] ?? 0) + 1;
      if (x.onu) console.log(`Désaccord ${id} ${r} : ${x.nom} / ONU${x.dit ? ' et France Diplomatie' : ''} : ${x.onu}`);
      f[r] = x;
    }
    // Quand le président gouverne lui-même, l'ONU peut citer en plus un Premier ministre : on le montre.
    delete f.premier;
    const [premier] = o.gouvernement.noms;
    // Le Gabon a supprimé le poste en 2025 ; la liste de l’ONU le mentionne encore.
    if (premier && id !== 'GAB' && f.etat && f.etat.nom === f.gouvernement?.nom && !memePersonne(premier, f.etat.nom)
      && !o.etat.noms.some(n => memePersonne(n, premier))) f.premier = premier;
  }
  data.onu = onu.date;
  console.log(`Dirigeants recoupés (liste ONU du ${onu.date}) : ${JSON.stringify(bilan)}`);
}

// Inflation et chômage ne sont gardés que si le FMI ne les contredit pas.
async function recoupement() {
  const an = new Date().getFullYear();
  const r = await fetch(`https://api.imf.org/external/sdmx/2.1/data/IMF.RES,WEO/.PCPIPCH+LUR+GGXWDG_NGDP.A?startPeriod=${an - 2}&endPeriod=${an}`, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} api.imf.org`);
  const series = lireSdmx(await r.text());
  if (Object.keys(series.PCPIPCH ?? {}).length < 100) throw new Error('réponse du FMI incomplète');
  data.ecarts = [];
  for (const [cle, indicateur] of [['inflation', 'PCPIPCH'], ['chomage', 'LUR']])
    for (const [id, f] of Object.entries(data.pays)) {
      const { donnee, ecart } = recouper(f[cle], series[indicateur]?.[id], an);
      if (ecart) { delete f[cle]; data.ecarts.push({ id, cle, ...ecart }); } else if (donnee) f[cle] = donnee;
    }
  // Eurostat ne couvre que l'Union : sans réponse, les chiffres du FMI restent marqués comme non recoupés.
  let union = {};
  try { union = lireEurostat(await get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10dd_edpt1?format=JSON&unit=PC_GDP&sector=S13&na_item=GD&time=${an - 1}`)); }
  catch (e) { console.error(`Eurostat : ${e.message}`); }
  for (const id of Object.keys(pays)) {
    const { donnee, ecart } = dette(series.GGXWDG_NGDP?.[id], union[id], an - 1);
    if (donnee) fiche(id).dette = donnee; else delete data.pays[id]?.dette;
    if (ecart) data.ecarts.push({ id, cle: 'dette', ...ecart });
  }
  console.log(`Dette : ${Object.values(data.pays).filter(f => f.dette).length} pays, dont ${Object.values(data.pays).filter(f => f.dette?.recoupe).length} confirmés par Eurostat`);
  console.log(`Recoupement : ${data.ecarts.length} chiffres écartés`);
}

// Cours officiel moyen de l'année (dollars pour un euro), pour afficher les montants en euros.
async function change() {
  const j = await get('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ert_bil_eur_a?format=JSON&currency=USD&statinfo=AVG&unit=NAC');
  data.taux = Object.fromEntries(Object.entries(j.dimension.time.category.index).filter(([an, i]) => +an >= 2000 && j.value[i]).map(([an, i]) => [an, j.value[i]]));
  if (!Object.keys(data.taux).length) throw new Error('cours de l’euro absent');
  console.log(`Cours de l'euro : ${JSON.stringify(Object.entries(data.taux).slice(-3))}`);
}

let echecs = 0;
for (const tache of [
  () => banqueMondiale('SP.POP.TOTL', 'population'),
  () => banqueMondiale('NY.GDP.MKTP.CD', 'pib'),
  () => banqueMondiale('SP.DYN.LE00.IN', 'esperance'),
  () => banqueMondiale('FP.CPI.TOTL.ZG', 'inflation'),
  () => banqueMondiale('SL.UEM.TOTL.ZS', 'chomage'),
  dirigeants,
  partisEtDates,
  partisWikipedia,
  elections,
  recoupement,
  change,
]) {
  try { await tache(); } catch (e) { echecs++; console.error(e.message); }
}
// Corrections manuelles, prioritaires, appliquées même si une source a échoué.
for (const [id, roles] of Object.entries(JSON.parse(fs.readFileSync('scripts/manual/dirigeants.json'))))
  for (const [role, v] of Object.entries(roles)) fiche(id)[role] = { parti: fiche(id)[role]?.nom === v.nom ? fiche(id)[role].parti : undefined, ...v };
try { await officiel(); } catch (e) { echecs++; console.error(e.message); }
if (echecs < 10) {
  data.maj = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(out, JSON.stringify(data));
}
console.log(`${Object.keys(data.pays).length} fiches enrichies, ${echecs} source(s) en échec`);
process.exitCode = echecs ? 1 : 0;
