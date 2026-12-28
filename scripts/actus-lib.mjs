// Lecture des flux, rattachement d'un titre à un pays, calcul des alertes.
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘',
  laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
export const texte = s => (s ?? '')
  .replace(/&amp;(?=#x?[0-9a-f]+;)/gi, '&')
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
    // Résumé et rubriques : servent au rattachement, ne sont ni conservés ni affichés.
    resume: texte(champ(bloc, 'description') ?? champ(bloc, 'summary')).slice(0, 600),
    rubriques: [...bloc.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi)].map(m => texte(m[1])).join(' · '),
    bloc,
  })).filter(a => a.titre && /^https?:\/\//.test(a.lien));
}

export const sansAccents = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'");
const echappe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Expressions qui contiennent un nom de pays sans le désigner.
const PIEGES = /New Mexico|New England|New Jersey|Nouveau-Mexique|Nueva York/g;

// Dirigeants, institutions et groupes : ils ne suffisent jamais à désigner le lieu d'un fait.
const ACTEURS = new Set(['Trump', 'Poutine', 'Putin', 'Xi Jinping', 'Zelensky', 'Zelenski', 'Netanyahu', 'Netanyahou', 'Macron', 'Lula',
  'Erdogan', 'Kim Jong-un', 'Kim Jong Un', 'Washington', 'Maison Blanche', 'White House', 'Casa Blanca', 'Pentagone', 'Pentagon',
  'Kremlin', 'Élysée', 'Elysée', 'Downing Street', 'Hamas', 'Hezbollah', 'Hizbulá']);

export function dictionnaire(world, pays, alias) {
  const formes = new Map(); // forme -> { id, casse, genre }
  const ajouter = (forme, id, casse = true, genre = casse ? 'lieu' : 'adjectif') => {
    const f = sansAccents(forme ?? '').trim();
    if (pays[id] && f.length >= 2) formes.set(casse ? f : f.toLowerCase(), { id, casse, f, genre });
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
    for (const a of liste) {
      const genre = ACTEURS.has(a) ? 'acteur' : a === 'American' || a === 'British' ? 'adjectif' : undefined;
      ajouter(a, id, a[0] !== a[0].toLowerCase(), genre);
    }
  // Les formes longues d'abord : « Soudan du Sud » avant « Soudan ».
  return [...formes.values()].sort((a, b) => b.f.length - a.f.length).map(({ id, casse, f, genre }) =>
    ({ id, genre, re: new RegExp(`(?<![\\p{L}\\p{N}-])${echappe(f)}(?![\\p{L}\\p{N}]|-\\p{Lu})`, casse ? 'gu' : 'giu') }));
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

// « La France condamne… », « Macron dénonce… » : seul ce qui suit le verbe situe le fait.
const REACTION = /^.*?(?<![a-z])(?:denonce(?:nt)?|condamne(?:nt)?(?! a )|deplore(?:nt)?|salue(?:nt)?|reagit|s'inquiete|condemns?|condemned(?! to )|denounce[sd]?|condena(?! a ))(?![a-z])/i;
// « près de la frontière avec le Niger » : le voisin situe le fait, il n'en est pas le lieu.
const FRONTIERE = /near (?:the )?[a-z-]+ border|(?:pres de|non loin de) la frontiere (?:avec (?:le |la |l')?|du |de la |de l'|de )?[a-z-]+/gi;
// « un Français tué », « a French national » : la nationalité d'une personne n'est pas un lieu.
const PERSONNE = /(?<![A-Za-z])(?:[Uu]n|[Uu]ne|[Dd]eux|[Tt]rois) (?:ressortissante?s? )?[A-Z][a-z-]*(?:ais|ain|ois|ien|een)[a-z]*|[A-Z][a-z]+ (?:national|citizen|tourist)s?(?![a-z])/g;

// Le ou les pays où le fait se produit, seuls concernés par les notifications.
export function lieux(titre, dico) {
  const faits = sansAccents(titre).replace(FRONTIERE, ' ').replace(PERSONNE, ' ')
    .split(/[,;:]| [-–—] /).map(p => p.replace(REACTION, ' ')).join(' · ');
  const trouver = genre => reperer(faits, dico.filter(d => (d.genre ?? 'lieu') === genre));
  // Un nom de pays ou de ville prime sur un adjectif : « frappes russes sur l'Ukraine » se passe en Ukraine.
  const noms = trouver('lieu');
  return noms.length ? noms : trouver('adjectif');
}

// Pays auxquels rattacher un titre : les lieux du fait, sinon les pays cités (sans notification).
export function situer(titre, dico) {
  const l = lieux(titre, dico);
  return { pays: l.length ? l : reperer(titre, dico), lieux: l };
}

// Chaque thème a une couleur : rouge (grave), jaune (tension), bleu (à connaître), vert (avancées).
// L'ordre compte : le premier thème reconnu l'emporte. Titres sans accents, en minuscules.
export const THEMES = [
  ['Mouvement social', 'jaune', 'greves?|huelgas?|(?:workers?|rail|doctors?|teachers?|nurses?|general) strikes?|strike action'],
  ['Crise diplomatique', 'jaune', 'guerre commerciale|trade war|guerra comercial|ambassadeur|ambassador|embajador|sanctions?|sanciones|riposte|represailles|retaliat\\w*|represalias|tensions?|tensiones|restrictions?|droits de douane|tariffs?|aranceles|expuls(?:e|es|ion) des? diplomates?|diplomatic row|crise diplomatique|military action|accion militar|action militaire|intervention militaire|espace aerien|airspace|espacio aereo'],
  ['Cyberattaque', 'jaune', 'cyber[- ]?attacks?|cyber[- ]?attaques?|ciberataques?|piratage|piratees?|hack(?:ed|ers?)?'],
  ['Libertés et presse', 'jaune', 'tortures?|detentions? (?:arbitraires?|clandestines?)|liberte de la presse|droit de travailler|censure\\w*|press freedom|libertad de prensa|al[- ]jazeera|al[- ]jazira'],
  ['Conflit armé', 'rouge', 'guerre(?! froide)|frappes? de precision|frappe sur|(?:estados unidos|ee uu|eeuu|israel|rusia) (?:ha |han )?atacado|(?:us|israel|russia)(?: has)? (?:struck|attacked)|misil(?:es)?|frappes|frappe (?:aerienne|russe|israelienne|americaine)|bombard\\w*|offensive|invasion|missiles?|drones?|war|strikes?|airstrikes?|shelling|troops|guerra|bombardeos?|cessez-le-feu|ceasefire|alto el fuego|treve|truce|tregua'],
  ['Catastrophe naturelle', 'rouge', 'intemperies|seisme|tremblement de terre|tsunami|cyclone|ouragan|typhon|inondations?|feux? de foret|eruption|coulees? de boue|glissements? de terrain|tempetes?|storms?|landslides?|mudslides?|earthquake|floods?|hurricane|typhoon|wildfires?|bushfires?|terremoto|inundaciones|huracan|sismo|secheresse|drought|sequia'],
  ['Accident ou catastrophe industrielle', 'rouge', 'explosions?|effondrement|naufrage|deraillement|crash|incendies?|maree noire|fuite toxique|blast|collapse[ds]?|derailment|shipwreck|oil spill|fire|derrumbe|naufragio|incendios?'],
  ['Crise sanitaire', 'rouge', 'epidemie|pandemie|ebola|cholera|famine|epidemic|outbreak|epidemia|hambruna'],
  ['Attentat et violences', 'rouge', 'attentats?|attaques?|massacre|fusillade|tue[es]*|morts|enlev(?:e|ee|es|ement)|kidnapp?\\w*|secuestr\\w*|kills?|killed|dead|shooting|bomb|bombing|attacks?|atentado|ataques?|muertos|matanza|tiroteo'],
  ['Mouvement social', 'jaune', 'violences (?:au|aux|a|en|dans)|emeutes?|manifestations?|manifestent|manifestants?|manifestantes|demonstrat\\w*|mobilisation|protests?|riots?|protestas|disturbios'],
  ['Crise politique', 'jaune', "suspendue?s? par la justice|coup d'etat|putsch|demission\\w*|destitution|motion de censure|etat d'urgence|loi martiale|coup|resigns?|impeach\\w*|no[- ]confidence|martial law|dimision|golpe|political crisis|crise politique|crisis politica"],
  ['Élections', 'bleu', 'elections?|second tour|premier tour|presidentielle|legislatives?|referendum|scrutin|vote|poll|elecciones|comicios|urnas'],
  ['Loi et institutions', 'bleu', 'projet de loi|proposition de loi|loi|reforme|constitution|parlement adopte|law|bill|reform|ley|reforma|decret|decree'],
  ['Accord et diplomatie', 'bleu', 'accord|cooperation militaire|military cooperation|traite|sommet|deal|talks|treaty|summit|agreement|acuerdo|tratado|cumbre|visite d\'etat|state visit'],
  ['Économie', 'bleu', 'recession|inflation|pib|gdp|banque centrale|central bank|banco central|budget|dette|debt|deuda|presupuesto'],
  ['Science, climat et culture', 'vert', 'prix nobel|nobel prize|premio nobel|decouverte|discovery|vaccin|vaccine|vacuna|mission spatiale|space mission|unesco|patrimoine mondial|world heritage|climat|climate|cop\\d+|biodiversite'],
].map(([nom, couleur, mots]) => ({ nom, couleur, re: new RegExp(`(?<![a-z])(?:${mots})(?![a-z])`) }));

export const PRIORITE = { rouge: 4, jaune: 3, bleu: 2, vert: 1 };
// Tournures qui emploient un mot grave sans décrire un drame : on les traite avant les thèmes.
const PREVENTION = /(?:pour (?:limiter|prevenir|eviter|reduire|lutter contre)|to (?:prevent|limit|reduce)) (?:les |des |the )?(?:risques? d['’])?(?:inondations?|floods?|seismes?|incendies?|feux de foret|epidemies?)/g;
const PRIORITAIRES = [
  [/(?:navire militaire|warship|buque de guerra)[^.]*(?:au large|apercu|repere|off the|frente a|costa)|(?:au large|off the coast|frente a la costa)[^.]*(?:navire militaire|warship|buque de guerra)|navire de guerre americain repere/, 'Crise diplomatique'],
  [/campagne de vaccination|vaccination campaign|campana de vacunacion/, 'Science, climat et culture'],
  [/sacudida economica|choc economique|economic shock/, 'Économie'],
];
// Un navire ou un avion « de guerre » ne signale pas des combats.
const MATERIEL = /(?:navires?|avions?|batiments?|buques?|aviones?) de guerr[ea]/g;
export function theme(titre) {
  const t = sansAccents(titre).toLowerCase().replace(PREVENTION, ' ').replace(MATERIEL, ' ');
  const force = PRIORITAIRES.find(([re]) => re.test(t) || re.test(sansAccents(titre).toLowerCase()));
  const trouve = force ? THEMES.find(x => x.nom === force[1]) : THEMES.find(x => x.re.test(t));
  // Du mauvais temps qui gêne les trajets n'est pas une catastrophe tant qu'aucune victime n'est annoncée.
  return trouve?.nom === 'Catastrophe naturelle' && PERTURBATION.test(t) && !bilan(titre) ? undefined : trouve;
}
const PERTURBATION = /(?<![a-z])(?:perturb\w*|disrupt\w*|vigilance (?:orange|jaune)|travel chaos|without power|sans electricite)(?![a-z])/;

// Titres légers (fêtes, réseaux sociaux, sport-spectacle) : écartés quand aucun thème ne les retient.
export function estLeger(titre) {
  const t = sansAccents(titre).toLowerCase();
  return /(?<![a-z])(?:influencers?|youtubers?|tiktokers?)(?![a-z])/.test(t)
    || (!theme(titre) && /(?<![a-z])(?:santa|christmas|noel|navidad|memes?|cricket|snowfall|horoscope)(?![a-z])/.test(t));
}

// Reportage d'ambiance, culture ou sport : pas de notification, sauf si des morts sont annoncés.
const ANECDOTE = /(?<![a-z])(?:pere noel|santa|concerts?|festivals?|cuisine|gastronomie|recettes?|creche|sapin|reveillon|football|tournoi|redonne le sourire|netflix|box[- ]office)(?![a-z])/;
export const estAnecdote = titre => ANECDOTE.test(sansAccents(titre).toLowerCase()) && !bilan(titre);

// Bilan humain annoncé dans un titre.
export function bilan(titre) {
  const t = sansAccents(titre).toLowerCase().replace(/(\d)[\s,.\u202f](?=\d{3}(?!\d))/g, '$1');
  const m = t.match(/(\d+)\s+(?:[a-z]+\s+)?(?:morts|tues|dead|killed|muertos)/)
    ?? t.match(/(?:kills?|killing|depasse|mata)\s+(?:at least\s+|au moins\s+)?(\d+)/);
  return m ? +m[1] : 0;
}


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

// Importance : nombre de médias différents (1 : point, 2 : repère, 3 et plus : repère pulsant).
export const niveau = medias => Math.min(medias, 3);
// Médias distincts : deux antennes d'un même groupe ne comptent qu'une fois.
export const compterMedias = articles => new Set(articles.map(a => a.source === 'RFI' ? 'France 24' : a.source)).size;
export const classer = (a, b) => PRIORITE[b.couleur] - PRIORITE[a.couleur] || b.niveau - a.niveau || b.medias - a.medias;

// Rouge : un fait grave rapporté par au moins trois médias, ou dont le bilan atteint dix morts.
export const gravite = (couleur, medias, morts) => couleur === 'rouge' && medias < 3 && morts < 10 ? 'jaune' : couleur;

export function alertes(articles) {
  const groupes = new Map();
  for (const a of articles.filter(a => !estRappel(a.titre ?? '') && !estAnecdote(a.titre ?? ''))) for (const id of a.lieux ?? a.pays) {
    if (!a.theme?.couleur) continue; // sans thème reconnu, pas de notification
    const cle = `${id}|${a.theme.nom}`;
    if (!groupes.has(cle)) groupes.set(cle, { id, theme: a.theme, liste: [] });
    groupes.get(cle).liste.push(a);
  }
  const parPays = {};
  for (const { id, theme: t, liste } of groupes.values()) {
    const medias = compterMedias(liste);
    let n = niveau(medias);
    // Au moins dix morts annoncés : repère complet même avec une seule source.
    if (t.couleur === 'rouge' && liste.some(a => (a.lieux ?? a.pays).length === 1 && bilan(a.titre ?? '') >= 10)) n = Math.max(n, 2);
    const couleur = gravite(t.couleur, medias, Math.max(0, ...liste.map(a => bilan(a.titre ?? ''))));
    (parPays[id] ??= []).push({ theme: t.nom, couleur, niveau: couleur === t.couleur ? n : 1, medias });
  }
  // Le repère du pays montre le plus prioritaire ; les autres restent listés dans sa fiche.
  return Object.fromEntries(Object.entries(parPays).map(([id, l]) => {
    l.sort(classer);
    return [id, { ...l[0], autres: l.slice(1) }];
  }));
}

// Une analyse nomme rarement le pays dans son titre : on regarde ensuite rubriques et résumé.
export function rattacherAnalyse(article, dico) {
  const direct = reperer(`${article.titre} · ${article.rubriques}`, dico);
  return direct.length ? direct : reperer(article.resume, dico);
}

// Cumul d'une collecte à l'autre, sans doublon, du plus récent au plus ancien.
// « groupe » désigne ce qui est plafonné ; une source encore absente d'un groupe y entre toujours.
export function cumuler(nouvelles, anciennes, maintenant, { jours = 120, maximum = 500, plafond = 12, groupe = id => id } = {}) {
  const parLien = new Map();
  for (const a of [...anciennes ?? [], ...nouvelles]) {
    if (!/^https?:\/\//.test(a?.lien) || !Array.isArray(a.pays) || typeof a.titre !== 'string') continue;
    // On garde la première date connue : un titre sans date ne doit pas rajeunir à chaque collecte.
    const vu = parLien.get(a.lien);
    parLien.set(a.lien, vu ? { ...a, date: Math.min(a.date, vu.date) } : a);
  }
  const groupes = new Map();
  return [...parLien.values()].filter(a => maintenant - a.date < jours * 864e5).sort((a, b) => b.date - a.date).filter(a => {
    const cles = a.pays.map(id => groupe(id, a));
    const utile = cles.some(k => (groupes.get(k)?.n ?? 0) < plafond || !groupes.get(k).sources.has(a.source));
    if (utile) for (const k of cles) {
      const g = groupes.get(k) ?? { n: 0, sources: new Set() };
      g.n++;
      g.sources.add(a.source);
      groupes.set(k, g);
    }
    return utile;
  }).slice(0, maximum);
}
