// Regroupe les titres d'un même événement et tient la mémoire des 30 derniers jours.
import { PRIORITE, estRappel, estAnecdote, bilan, compterMedias, gravite, sansAccents } from './actus-lib.mjs';

const VIDES = new Set(('apres avant entre contre depuis pendant selon leurs cette comme leur plus moins dans pour avec sans sous chez ' +
  'after before about against their there which would could should says said from with over into more than have been will ' +
  'sobre entre desde hasta contra segun para como este esta porque direct direc en directo live update').split(' '));
// Racines des mots significatifs : les cinq premières lettres suffisent à rapprocher « attaque » et « attack ».
// Mêmes notions en français, anglais et espagnol, pour rapprocher les titres d'une langue à l'autre.
const NOTIONS = [['qatt', 'frappes?|strikes?|attaques?|attacks?|ataques?|atacad[ao]s?|bombard\\w*|shelling'], ['qmis', 'missiles?|misil(?:es)?'],
  ['qino', 'inondations?|floods?|inundaciones|crues?'], ['qgli', 'glissements?|landslides?|mudslides?|coulees?|aludes?'],
  ['qtre', 'treve|truce|ceasefire|tregua|cessez-le-feu|alto el fuego'], ['qtem', 'tempetes?|storms?|tormentas?'],
  ['qpuc', 'puces?|chips?'], ['qpre', 'al[- ]?jazeera|al[- ]?jazira'], ['qexp', 'explosions?|blast'], ['qinc', 'incendies?|fire|incendios?']]
  .map(([n, m]) => [n, new RegExp(`(?<![a-z])(?:${m})(?![a-z])`, 'g')]);
const decouper = t => NOTIONS.reduce((s, [n, re]) => s.replace(re, ` ${n} `), t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()).split(/[^a-z0-9]+/);
// Pour ces thèmes, un même théâtre (mêmes pays) forme un seul dossier.
const DOSSIERS = ['Conflit armé', 'Catastrophe naturelle', 'Libertés et presse'];
export const racines = (titre, ignorer = new Set()) => new Set(decouper(titre)
  .filter(m => (m.length >= 4 || /^\d{2,}$/.test(m)) && !VIDES.has(m)).map(m => m.slice(0, 5)).filter(m => !ignorer.has(m)));
export const racinesDesNoms = noms => new Set(noms.flatMap(n => [...racines(n ?? '')]));

const communs = (a, b) => [...a].filter(x => b.has(x)).length;

export function memeEvenement(a, b, ignorer) {
  if (a.theme !== b.theme || Math.abs(a.date - b.date) > 48 * 3600e3) return false;
  const pays = a.pays.filter(p => b.pays.includes(p)).length;
  if (!pays) return false;
  if (DOSSIERS.includes(a.theme) && (pays === a.pays.length || pays === b.pays.length)) return true;
  const mots = communs(racines(a.titre, ignorer), racines(b.titre, ignorer));
  const memesPays = pays === a.pays.length && pays === b.pays.length;
  return mots >= 2 || (memesPays && mots >= 1);
}

// Ordre « À la une » : nombre de médias, gravité du thème, bilan humain, puis fraîcheur.
export const importance = (e, maintenant = Date.now()) =>
  3 * e.medias + PRIORITE[e.couleur] + Math.min(3, Math.log10(e.morts + 1)) - (maintenant - e.date) / (12 * 36e5);

// Un fait majeur, mis en avant à l'ouverture : confirmé par trois médias au moins, et soit un tournant
// (annoncé par deux titres), soit au moins vingt morts, soit une reprise presque générale.
const TOURNANTS = new RegExp("(?<![a-z])(?:coup d'etat|putsch|coup attempt|declare la guerre|declaration de guerre|entre en guerre|declares war" +
  "|(?:accord|annoncent?|concluent?|signent?|entre en vigueur)[^.:]{0,40}(?:cessez-le-feu|treve)|(?:agree\\w*|announce\\w*)[^.:]{0,40}ceasefire" +
  "|(?:assassinat|mort|deces|death|assassination) (?:du|de la|of the|of) (?:president|premier ministre|prime minister)" +
  "|(?:president|premier ministre|gouvernement)[^.:]{0,40}(?:renverse|destitue|assassine|demissionne)|resigns as (?:prime minister|president)" +
  "|loi martiale|martial law|(?:treve|cessez-le-feu|ceasefire)[^.:]{0,90}(?:entree? en vigueur|a debute|a commence|takes effect|comes into (?:force|effect))" +
  "|debut de la treve)(?![a-z])");
// Un titre qui envisage, réclame ou rappelle n'annonce rien.
const HYPOTHESE = /\?|(?<![a-z])(?:pourrait|craint|crainte|menace|reclame|appelle|refuse|rejette|echec|sans|projet|tentative de negocier|could|may|calls? for|rejects?|anniversaire|il y a)(?![a-z])/;
export const SEUIL_MORTS = 20;
// Une frappe ou une invasion accomplie d'un État contre un autre, hors des guerres déjà suivies : une escalade.
const ATTAQUE = new RegExp("(?<![a-z])(?:bombarde(?:nt)?|frappes? de precision|(?:lance|mene)(?:nt)? (?:une |des )?(?:frappes?|offensive|attaque militaire)" +
  "|envahit|envahissent|(?:us|israel|russia)(?: has)? (?:struck|attacked|bombed|invaded)|strikes on|bombardea(?:n)?|(?:ha|han) (?:atacado|bombardeado)|invade(?:n)?)(?![a-z])");
export function estMajeur(e, titres, guerres = []) {
  if (e.medias < 3) return false;
  const suivie = guerres.some(g => e.pays?.includes(g.coeur) && e.pays.every(p => g.pays.includes(p)));
  if (e.theme === 'Conflit armé' && e.pays?.length >= 2 && !suivie
    && titres.filter(t => { const n = sansAccents(t).toLowerCase(); return ATTAQUE.test(n) && !HYPOTHESE.test(n); }).length >= 2) return true;
  if (titres.filter(t => { const n = sansAccents(t).toLowerCase(); return TOURNANTS.test(n) && !HYPOTHESE.test(n); }).length >= 2) return true;
  // Un bilan cumulé sur une longue période (épidémie, « depuis le début ») n'est pas un fait nouveau.
  const cumul = e.theme === 'Crise sanitaire' || titres.some(t => /(?<![a-z])(?:depuis|since|en \d+ ans)(?![a-z])/.test(sansAccents(t).toLowerCase()));
  return (e.morts >= SEUIL_MORTS && !cumul) || e.medias >= 5;
}

// Le libellé d'un événement : un titre qui annonce le fait plutôt qu'une analyse ou une question.
// Une citation en tête de titre est un avis.
const ANALYSE = /\?|^\s*[«"“]|(?<![a-z])(?:analysis|analyse|tout comprendre|pourquoi|why|comment |how |decryptage|recit|temoignage|watch|en images|argument)(?![a-z])/;
const NOMINAL = /(?<![a-z])(?:bombardements? american\w*|frappes (?:americaines )?(?:sur|contre)|attaque americaine)(?![a-z])/;
function rangDuTitre(titre) {
  const t = sansAccents(titre).toLowerCase();
  if (ANALYSE.test(t)) return 0;
  if (HYPOTHESE.test(t) || /^apres /.test(t)) return 1;
  if (TOURNANTS.test(t) || ATTAQUE.test(t)) return 4;
  const i = t.search(NOMINAL);
  return i < 0 ? 1 : i < 12 ? 3 : 2;
}

// Les titres français d'abord pour servir de libellé.
const FRANCAIS = ['Le Monde', 'France 24', 'RFI', 'ONU Info'];
export function evenements(articles, themes, ignorer, guerres, anciens = []) {
  const couleurs = new Map(themes.map(t => [t.nom, t.couleur]));
  const groupes = [];
  // Les titres citant le plus de pays ouvrent les dossiers ; on compare au premier pour éviter les chaînes.
  for (const a of [...articles].sort((x, y) => y.pays.length - x.pays.length || y.date - x.date)) {
    if (!couleurs.has(a.theme) || estRappel(a.titre) || estAnecdote(a.titre)) continue;
    const g = groupes.find(g => memeEvenement(a, g[0], ignorer));
    g ? g.push(a) : groupes.push([a]);
  }
  return groupes.map(g => {
    g.sort((a, b) => b.date - a.date);
    const francais = g.filter(a => FRANCAIS.includes(a.source)), choix = francais.length ? francais : g;
    // Parmi les titres qui nomment le fait sans verbe, le plus ancien est le plus proche de l'annonce.
    let tete = [...choix].sort((a, b) => rangDuTitre(b.titre) - rangDuTitre(a.titre) || (rangDuTitre(a.titre) === 3 ? a.date - b.date : 0))[0];
    // Le titre qui annonçait le fait peut avoir quitté la collecte : on garde celui déjà publié.
    const avant = anciens.find(x => x.majeur && x.theme === tete.theme && rangDuTitre(x.titre) === 4 && x.liens.some(l => g.some(a => a.lien === l)));
    if (avant && rangDuTitre(tete.titre) < 4) tete = { ...tete, titre: avant.titre };
    const compte = new Map();
    for (const a of g) for (const p of a.pays) compte.set(p, (compte.get(p) ?? 0) + 1);
    // Un pays cité par un seul titre d'un long dossier n'est pas au cœur de l'événement.
    const pays = [...compte].filter(([, n]) => n >= Math.max(1, Math.floor(g.length / 3))).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const medias = compterMedias(g), morts = Math.max(...g.map(a => bilan(a.titre)));
    const e = { titre: tete.titre, theme: tete.theme, couleur: gravite(couleurs.get(tete.theme), medias, morts), pays,
      medias, date: g[0].date, liens: g.map(a => a.lien), morts };
    return estMajeur(e, g.map(a => a.titre), guerres) ? { ...e, majeur: true } : e;
  }).sort((a, b) => importance(b) - importance(a) || b.date - a.date);
}

// Un événement marquant par pays et par jour, gardé 30 jours.
export function memoriser(ancien, liste, maintenant) {
  const jour = t => new Date(t).toISOString().slice(0, 10);
  const h = structuredClone(ancien ?? {});
  for (const e of liste) {
    const j = jour(e.date);
    for (const id of e.pays) {
      const actuel = (h[j] ??= {})[id];
      if (!actuel || e.medias > actuel.medias || (e.medias === actuel.medias && PRIORITE[e.couleur] > PRIORITE[actuel.couleur]))
        h[j][id] = { titre: e.titre, lien: e.liens[0], theme: e.theme, couleur: e.couleur, medias: e.medias };
    }
  }
  const limite = jour(maintenant - 30 * 864e5);
  return Object.fromEntries(Object.entries(h).filter(([j]) => j >= limite).sort());
}

// Le fil d'une crise : les titres qui la concernent, gardés trente jours.
export function concerne(a, c) {
  const { seul, paire, mots } = c.fil ?? {};
  if (seul && a.pays.includes(seul)) return true;
  if (paire && paire.split(' ').every(id => a.pays.includes(id))) return true;
  return !!mots && a.pays.some(id => c.pays.includes(id)) && new RegExp(`(?<![a-z])(?:${mots})`).test(sansAccents(a.titre).toLowerCase());
}
const HORS_SUJET = /(?<![a-z])(?:netflix|serie|film|cinema)(?![a-z])/;
export function filsDeCrise(articles, contextes, anciens, maintenant, ignorer, { jours = 30, maximum = 60 } = {}) {
  return Object.fromEntries(contextes.map(c => {
    const vus = new Map();
    for (const a of [...anciens?.[c.id] ?? [], ...articles])
      if (/^https?:\/\//.test(a?.lien) && typeof a.titre === 'string' && Array.isArray(a.pays) && maintenant - a.date < jours * 864e5
        && concerne(a, c) && !estRappel(a.titre) && !estAnecdote(a.titre) && !HORS_SUJET.test(sansAccents(a.titre).toLowerCase()))
        vus.set(a.lien, { titre: a.titre, lien: a.lien, source: a.source, date: Math.min(a.date, vus.get(a.lien)?.date ?? a.date), pays: a.pays });
    const liste = [...vus.values()].sort((a, b) => b.date - a.date).slice(0, maximum);
    // La même nouvelle chez plusieurs médias ne fait qu'une ligne : on marque les reprises, le français passant en tête.
    const tetes = [];
    for (const a of [...liste].sort((x, y) => FRANCAIS.includes(y.source) - FRANCAIS.includes(x.source))) {
      const r = racines(a.titre, ignorer);
      const tete = tetes.find(t => Math.abs(t.a.date - a.date) < 48 * 3600e3 && (t.a.titre === a.titre || communs(r, t.r) >= 3));
      if (tete) a.repris = tete.a.lien; else tetes.push({ a, r });
    }
    return [c.id, liste];
  }).filter(([, l]) => l.length));
}
