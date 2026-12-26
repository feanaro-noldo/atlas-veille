// Regroupe les titres d'un même événement et tient la mémoire des 30 derniers jours.
import { PRIORITE, estRappel } from './actus-lib.mjs';

const VIDES = new Set(('apres avant entre contre depuis pendant selon leurs cette comme leur plus moins dans pour avec sans sous chez ' +
  'after before about against their there which would could should says said from with over into more than have been will ' +
  'sobre entre desde hasta contra segun para como este esta porque direct direc en directo live update').split(' '));
// Racines des mots significatifs : les cinq premières lettres suffisent à rapprocher « attaque » et « attack ».
const decouper = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/);
export const racines = (titre, ignorer = new Set()) => new Set(decouper(titre)
  .filter(m => (m.length >= 4 || /^\d{2,}$/.test(m)) && !VIDES.has(m)).map(m => m.slice(0, 5)).filter(m => !ignorer.has(m)));
export const racinesDesNoms = noms => new Set(noms.flatMap(n => [...racines(n ?? '')]));

const communs = (a, b) => [...a].filter(x => b.has(x)).length;

export function memeEvenement(a, b, ignorer) {
  if (a.theme !== b.theme || Math.abs(a.date - b.date) > 48 * 3600e3) return false;
  const pays = a.pays.filter(p => b.pays.includes(p)).length;
  if (!pays) return false;
  const mots = communs(racines(a.titre, ignorer), racines(b.titre, ignorer));
  const memesPays = pays === a.pays.length && pays === b.pays.length;
  return mots >= 2 || (memesPays && mots >= 1);
}

// Les titres français d'abord pour servir de libellé.
const FRANCAIS = ['Le Monde', 'France 24'];
export function evenements(articles, themes, ignorer) {
  const couleurs = new Map(themes.map(t => [t.nom, t.couleur]));
  const groupes = [];
  for (const a of [...articles].sort((x, y) => y.date - x.date)) {
    if (!couleurs.has(a.theme) || estRappel(a.titre)) continue;
    const g = groupes.find(g => g.some(b => memeEvenement(a, b, ignorer)));
    g ? g.push(a) : groupes.push([a]);
  }
  return groupes.map(g => {
    const tete = g.find(a => FRANCAIS.includes(a.source)) ?? g[0];
    const compte = new Map();
    for (const a of g) for (const p of a.pays) compte.set(p, (compte.get(p) ?? 0) + 1);
    // Un pays cité par un seul titre d'un long dossier n'est pas au cœur de l'événement.
    const pays = [...compte].filter(([, n]) => n >= Math.max(1, Math.floor(g.length / 3))).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    return { titre: tete.titre, theme: tete.theme, couleur: couleurs.get(tete.theme), pays,
      medias: new Set(g.map(a => a.source)).size, date: Math.max(...g.map(a => a.date)), liens: g.map(a => a.lien) };
  }).sort((a, b) => b.medias - a.medias || PRIORITE[b.couleur] - PRIORITE[a.couleur] || b.date - a.date);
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
