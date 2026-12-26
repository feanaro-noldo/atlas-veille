// Lecture des flux, rattachement d'un titre à un pays, calcul des alertes.
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘',
  laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
export const texte = s => (s ?? '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#'
    ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1))
    : ENTITES[e] ?? m)
  .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

const champ = (bloc, nom) => bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, 'i'))?.[1];

// RSS 2.0, RSS 1.0 et Atom.
export function lireFlux(xml) {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map(([bloc]) => ({
    titre: texte(champ(bloc, 'title')),
    lien: texte(champ(bloc, 'link')) || texte(bloc.match(/<link[^>]*href="([^"]+)"/i)?.[1]),
    date: Date.parse(texte(champ(bloc, 'pubDate') ?? champ(bloc, 'dc:date') ?? champ(bloc, 'published') ?? champ(bloc, 'updated'))),
    bloc,
  })).filter(a => a.titre && /^https?:\/\//.test(a.lien));
}

const sansAccents = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'");
const echappe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Expressions qui contiennent un nom de pays sans le désigner.
const PIEGES = /New Mexico|New England|New Jersey|Nouveau-Mexique|Nueva York/g;

export function dictionnaire(world, pays, alias) {
  const formes = new Map(); // forme -> { id, casse }
  const ajouter = (forme, id, casse = true) => {
    const f = sansAccents(forme ?? '').trim();
    if (pays[id] && f.length >= 2) formes.set(casse ? f : f.toLowerCase(), { id, casse, f });
  };
  for (const c of world) {
    const id = c.cca3;
    for (const n of [c.name.common, c.translations.fra?.common, c.translations.spa?.common, pays[id]?.nom]) ajouter(n, id);
    const cap = pays[id]?.capitale.split(' (')[0];
    if (cap?.length >= 5 && !cap.includes(',')) ajouter(cap, id);
    // Gentilés : les plus courts et les homonymes créent trop d'erreurs.
    for (const d of [c.demonyms?.fra?.m, c.demonyms?.fra?.f, c.demonyms?.eng?.m])
      if (d?.length >= 6 && !['british', 'american', 'dominican', 'guinean', 'congolais', 'congolese'].includes(d.toLowerCase()))
        for (const x of [d, d.endsWith('s') ? d : d + 's']) ajouter(x, id, false);
  }
  for (const [id, liste] of Object.entries(alias))
    for (const a of liste) ajouter(a, id, a[0] !== a[0].toLowerCase());
  // Les formes longues d'abord : « Soudan du Sud » avant « Soudan ».
  return [...formes.values()].sort((a, b) => b.f.length - a.f.length).map(({ id, casse, f }) =>
    ({ id, re: new RegExp(`(?<![\\p{L}\\p{N}-])${echappe(f)}(?![\\p{L}\\p{N}]|-\\p{Lu})`, casse ? 'gu' : 'giu') }));
}

export function reperer(titre, dico) {
  let reste = sansAccents(titre).replace(PIEGES, ' ');
  const trouves = new Set();
  for (const { id, re } of dico) {
    const apres = reste.replace(re, ' | ');
    if (apres !== reste) { trouves.add(id); reste = apres; }
  }
  return [...trouves].slice(0, 3);
}

// Thèmes, du plus grave au moins grave. Titres sans accents, en minuscules.
const THEMES = [
  ['Cyber', 1, 'cyber[- ]?attacks?|cyber[- ]?attaques?|ciberataques?'],
  ['Presse et libertés', 1, "liberte de la presse|droit de travailler|censure\\w*|press freedom|libertad de prensa|interdite? au|al[- ]jazeera|al[- ]jazira"],
  ['Conflit', 3, 'guerre(?! froide)|frappes?|bombard\\w*|offensive|invasion|missiles?|drones?|war|strikes?|airstrikes?|shelling|troops|guerra|bombardeos?|cessez-le-feu|ceasefire|alto el fuego|treve|truce|tregua|military action|accion militar|action militaire|intervention militaire'],
  ['Catastrophe', 3, 'seisme|tremblement de terre|tsunami|cyclone|ouragan|typhon|inondations?|incendies?|eruption|coulees? de boue|glissements? de terrain|tempetes?|famine|epidemie|storms?|landslides?|mudslides?|crash|earthquake|floods?|hurricane|typhoon|wildfires?|terremoto|inundaciones|huracan|incendios?|sismo'],
  ['Attentat ou violences', 3, "attentats?|attaque|massacre|fusillade|tues?|morts|kills?|killed|dead|shooting|bomb|bombing|attack|atentado|ataques?|muertos|matanza|tiroteo"],
  ['Crise politique', 2, "coup d'etat|putsch|demission\\w*|destitution|emeutes?|manifestations?|etat d'urgence|loi martiale|coup|resigns?|impeach\\w*|protests?|riots?|martial law|dimision|golpe|protestas|disturbios|political crisis|crise politique"],
  ['Élections', 1, 'elections?|presidentielle|legislatives?|referendum|scrutin|vote|poll|elecciones|comicios|urnas'],
  ['Diplomatie', 1, 'sommet|accord|sanctions|traite|summit|deal|talks|treaty|cumbre|acuerdo|aranceles|tariffs?|droits de douane|ambassadeur|ambassador|embajador'],
].map(([nom, gravite, mots]) => ({ nom, gravite, re: new RegExp(`(?<![a-z])(?:${mots})(?![a-z])`) }));

// Bilan humain annoncé dans un titre.
export function bilan(titre) {
  const t = sansAccents(titre).toLowerCase().replace(/(\d)[\s,.\u202f](?=\d{3}(?!\d))/g, '$1');
  const m = t.match(/(\d+)\s+(?:[a-z]+\s+)?(?:morts|tues|dead|killed|muertos)/)
    ?? t.match(/(?:kills?|killing|depasse|mata)\s+(?:at least\s+|au moins\s+)?(\d+)/);
  return m ? +m[1] : 0;
}

export const theme = titre => THEMES.find(t => t.re.test(sansAccents(titre).toLowerCase()));

// Un rappel (anniversaire, histoire, rétrospective) n'est pas un événement en cours.
const RAPPEL = new RegExp(`(?<![a-z])(?:${[
  'il y a (?:\\d+|un|une|deux|trois|quatre|cinq|dix|vingt|trente|cinquante) (?:ans?|annees|siecles?|decennies)',
  '(?:\\d+|one|two|three|five|ten|twenty|fifty) (?:years?|decades?|centur(?:y|ies)) (?:ago|on|after|since)', 'hace (?:\\d+|un|dos|tres|cinco|diez|veinte) (?:anos?|siglos?|decadas?)',
  '\\d+ (?:ans|annees) (?:apres|plus tard)', '\\d+ anos (?:despues|de)', '\\d+(?:e|er|eme|th|st|nd|rd|o) anniversa\\w*', 'anniversa(?:ire|ry)', 'aniversario', 'commemor\\w*', 'conmemor\\w*',
  'guerre froide', 'cold war', 'guerra fria', '(?:premiere|seconde|deuxieme) guerre mondiale', 'world war (?:i|ii|one|two)', '(?:first|second) world war', '(?:primera|segunda) guerra mundial',
  'retrospective', 'retour sur', 'looking back', 'archives?', 'l\'annee \\d{4}', '\\d{4} in review', 'resumen del ano',
].join('|')})(?![a-z])`);

export function estRappel(titre, maintenant = new Date()) {
  const t = sansAccents(titre).toLowerCase();
  if (RAPPEL.test(t)) return true;
  // Une année ancienne date le sujet, sauf après « depuis », qui décrit la situation présente.
  const limite = maintenant.getUTCFullYear() - 1;
  return [...t.replace(/(?:depuis|since|desde) (?:\w+ )?(?:19|20)\d\d/g, '').matchAll(/(?<![a-z])(?:en|in|de|of|from|annees) ((?:19|20)\d\d)(?![\d%]| (?:morts|personnes|people|muertos))/g)]
    .some(m => +m[1] < limite);
}

// Niveau : nombre de médias différents sur le même pays et le même thème.
export function niveau(gravite, medias) {
  if (gravite === 3 && medias >= 3) return 3;
  if ((gravite >= 2 && medias >= 2) || medias >= 3) return 2;
  return gravite >= 2 ? 1 : 0;
}

export function alertes(articles) {
  const groupes = new Map();
  for (const a of articles.filter(a => !estRappel(a.titre ?? ''))) for (const id of a.pays) {
    const cle = `${id}|${a.theme?.nom ?? ''}`;
    if (!groupes.has(cle)) groupes.set(cle, { id, theme: a.theme, liste: [] });
    groupes.get(cle).liste.push(a);
  }
  const out = {};
  for (const { id, theme: t, liste } of groupes.values()) {
    const medias = new Set(liste.map(a => a.source)).size;
    let n = t ? niveau(t.gravite, medias) : 0; // sans thème reconnu, pas d'alerte
    // Au moins dix morts : alerte même avec une seule source.
    if (t?.gravite === 3 && liste.some(a => a.pays.length === 1 && bilan(a.titre ?? '') >= 10)) n = Math.max(n, 2);
    const mieux = n > (out[id]?.niveau ?? 0) || (n === out[id]?.niveau && medias > out[id].medias);
    if (n && mieux) out[id] = { niveau: n, theme: t.nom, medias };
  }
  return out;
}
