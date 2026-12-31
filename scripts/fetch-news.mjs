// Collecte les titres et liens des flux et des alertes GDACS. Aucun contenu d'article n'est repris.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { filsDeCrise, evenements, memoriser, racinesDesNoms } from './evenements-lib.mjs';
import { THEMES, lireFlux, dictionnaire, reperer, situer, theme, alertes, estRappel, estLeger, requalifier, classer, rattacherAnalyse, cumuler, texte } from './actus-lib.mjs';
const lire = f => JSON.parse(fs.readFileSync(f));
const world = createRequire(import.meta.url)('./noms.json');
const pays = lire('site/data/pays.json');
const dico = dictionnaire(world, pays, lire('scripts/manual/alias.json'));
const HEURE = 3600e3, maintenant = Date.now();

const classement = titre => estRappel(titre) ? { nom: 'Rappels et histoire' } : theme(titre);

async function telecharger(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000),
    headers: { 'User-Agent': 'atlas-veille/0.1 (lecteur RSS personnel)', Accept: 'application/rss+xml, application/xml, text/xml' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const octets = Buffer.from(await r.arrayBuffer());
  const latin = /encoding=["']iso-8859-1/i.test(octets.subarray(0, 200).toString('latin1'));
  return new TextDecoder(latin ? 'latin1' : 'utf-8').decode(octets);
}

const articles = [], analyses = [], etat = [];
for (const s of lire('scripts/manual/sources.json')) {
  let items = [], erreur = '';
  for (const url of s.urls) {
    try { items = lireFlux(await telecharger(url)); erreur = items.length ? '' : 'flux vide'; }
    catch (e) { erreur = e.message; }
    if (items.length) break;
  }
  const age = s.role === 'alerte' ? 48 * HEURE : 45 * 24 * HEURE;
  let lies = 0;
  for (const i of items) {
    const date = Number.isNaN(i.date) ? maintenant : i.date;
    if (maintenant - date > age) continue;
    const ou = s.role === 'alerte' ? situer(i.titre, dico) : null;
    const ids = ou ? ou.pays : rattacherAnalyse(i, dico);
    if (!ids.length || (s.role === 'alerte' && estLeger(i.titre))) continue;
    lies++;
    (s.role === 'alerte' ? articles : analyses).push({ titre: i.titre, lien: i.lien, source: s.nom, date, pays: ids, ...ou && { lieux: ou.lieux }, theme: classement(i.titre) });
  }
  etat.push({ nom: s.nom, lus: items.length, lies, erreur });
}

// On reprend ce que le site publie déjà : les actualités restent 48 h, les analyses 120 jours.
const [proprietaire, depot] = (process.env.GITHUB_REPOSITORY ?? 'feanaro-noldo/atlas-veille').split('/');
let publie = {};
try {
  publie = JSON.parse(await telecharger(`https://${proprietaire.toLowerCase()}.github.io/${depot}/data/actus.json?t=${maintenant}`));
} catch (e) {
  // Site injoignable : la copie mise en cache par le flux précédent évite de perdre la mémoire.
  console.log('Site précédent indisponible :', e.message);
  try { publie = lire('site/data/actus.json'); } catch { console.log('Aucune copie locale.'); }
}
// Pays et thème sont recalculés depuis le titre, avec les règles du jour. GDACS est relu à chaque fois.
const reprises = (publie.articles ?? []).filter(a => a.source !== 'GDACS' && typeof a.titre === 'string' && !estLeger(a.titre))
  .map(a => ({ ...a, ...situer(a.titre, dico), theme: classement(a.titre) })).filter(a => a.pays.length);
articles.splice(0, articles.length, ...cumuler(articles, reprises, maintenant,
  { jours: 2, maximum: 1000, plafond: 10, groupe: (id, a) => `${id}|${a.theme?.nom ?? ''}` }));
const guerres = lire('site/data/dossiers.json');
articles.splice(0, articles.length, ...requalifier(articles, guerres));
const niveaux = alertes(articles);
try { // GDACS (ONU et Commission européenne) : alertes orange et rouges.
  const items = lireFlux(await telecharger('https://www.gdacs.org/xml/rss.xml'));
  let lies = 0;
  for (const i of items) {
    const couleur = texte(i.bloc.match(/<gdacs:alertlevel>([^<]*)/i)?.[1]);
    const id = texte(i.bloc.match(/<gdacs:iso3>([^<]*)/i)?.[1]);
    const enCours = texte(i.bloc.match(/<gdacs:iscurrent>([^<]*)/i)?.[1]) !== 'false';
    if (!pays[id] || !enCours || !['Orange', 'Red'].includes(couleur) || maintenant - i.date > 7 * 24 * HEURE) continue;
    lies++;
    // Titre reconstruit en français à partir des champs GDACS.
    const champ = nom => texte(i.bloc.match(new RegExp(`<gdacs:${nom}[^>]*>([^<]*)`, 'i'))?.[1]);
    const type = { EQ: 'Séisme', TC: 'Cyclone', FL: 'Inondations', VO: 'Éruption volcanique', DR: 'Sécheresse', WF: 'Feux de forêt' }[champ('eventtype')];
    const magnitude = champ('eventtype') === 'EQ' && i.titre.match(/Magnitude ([\d.]+)/i)?.[1];
    const titre = type ? `${type}${magnitude ? ` de magnitude ${magnitude.replace('.', ',').replace(/M$/, '')}` : ''} : alerte ${couleur === 'Red' ? 'rouge' : 'orange'} GDACS (${pays[id].nom})` : i.titre;
    articles.push({ titre, lien: i.lien, source: 'GDACS', date: i.date || maintenant, pays: [id] });
    if (couleur !== 'Red') continue;
    const n = 3;
    const gdacs = { theme: 'Catastrophe naturelle', couleur: 'rouge', niveau: n, medias: 1 };
    const l = [gdacs, ...niveaux[id] ? [niveaux[id], ...niveaux[id].autres] : []].sort(classer)
      .filter((x, k, t) => t.findIndex(y => y.theme === x.theme) === k).map(({ autres, ...x }) => x);
    niveaux[id] = { ...l[0], autres: l.slice(1) };
    articles.at(-1).theme = { nom: 'Catastrophe naturelle' };
  }
  etat.push({ nom: 'GDACS', lus: items.length, lies, erreur: items.length ? '' : 'flux vide' });
} catch (e) { etat.push({ nom: 'GDACS', lus: 0, lies: 0, erreur: e.message }); }

console.table(etat);
const nettoyer = l => l.sort((a, b) => b.date - a.date).map(({ theme: t, sansAlerte: _, ...a }) => ({ ...a, theme: t?.nom }));
const propres = nettoyer(articles);
const noms = racinesDesNoms(world.flatMap(c => [c.name.common, c.translations.fra?.common, c.translations.spa?.common,
  c.demonyms?.fra?.m, c.demonyms?.fra?.f, c.demonyms?.eng?.m, pays[c.cca3]?.capitale]));
const liste = evenements(propres.map(a => ({ ...a, pays: a.lieux?.length ? a.lieux : a.pays })), THEMES, noms, guerres, publie.evenements);
fs.writeFileSync('site/data/actus.json', JSON.stringify({
  evenements: liste, historique: memoriser(publie.historique, liste, maintenant),
  fils: filsDeCrise(propres.filter(a => a.source !== 'GDACS'), lire('site/data/contextes.json'), publie.fils, maintenant, noms),
  maj: maintenant, sources: etat, alertes: niveaux, articles: propres.map(({ lieux: _, ...a }) => a), analyses: cumuler(nettoyer(analyses), publie.analyses, maintenant),
}));
console.log(`${liste.length} événements, ${articles.length} articles, ${analyses.length} analyses collectées (${publie.analyses?.length ?? 0} déjà publiées), ${reprises.length} titres repris, ${Object.keys(niveaux).length} pays en alerte`);
