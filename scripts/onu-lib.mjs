// Liste publique du Protocole de l'ONU (chefs d'État et de gouvernement), lue après « pdftotext -bbox-layout ».
const ENTITES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
// Noms employés par l'ONU qui diffèrent de ceux de notre liste de pays.
const ALIAS = { 'bolivia plurinational state of': 'BOL', 'brunei darussalam': 'BRN', 'cabo verde': 'CPV', 'congo': 'COG', 'cote d ivoire': 'CIV',
  'democratic people s republic of korea': 'PRK', 'democratic republic of the congo': 'COD', 'iran islamic republic of': 'IRN',
  'lao people s democratic republic': 'LAO', 'micronesia federated states of': 'FSM', 'netherlands kingdom of the': 'NLD', 'republic of korea': 'KOR',
  'republic of moldova': 'MDA', 'russian federation': 'RUS', 'syrian arab republic': 'SYR', 'turkiye': 'TUR', 'united kingdom': 'GBR',
  'united kingdom of great britain and northern ireland': 'GBR', 'united republic of tanzania': 'TZA', 'united states of america': 'USA',
  'venezuela bolivarian republic of': 'VEN', 'viet nam': 'VNM', 'holy see': 'VAT', 'state of palestine': 'PSE', 'eswatini': 'SWZ', 'naoero': 'NRU', 'saint vincent and the grenadines': 'VCT', 'timor leste': 'TLS' };
const POLITESSE = /^(?:his|her|their|son|sa|su|the right|the most|vuestra)\b.*(?:excellency|excellencies|excellence|majest\w*|highness|altesse|alteza|holiness)|^excelent[ií]sim[oa]/i;
const CIVILITE = /^(?:lord|le roi|la reine|(?:le )?g[ée]n[ée]ral(?: de division)?|first lt\.? general|brigadier(?: \(ret['’]d\))?|(?:his eminence\s*\+?\s*)?cardinal|(?:mr|mrs|ms|dr|prof|sir|dame)\.?|monsieur|madame|monseigneur|se[ñn]ora?|don|do[ñn]a)\s+/i;
const VIDE = /^(?:\.\.\.|…|none|vacant|same as head of state|no prime minister|the emperor of japan|)$/i;

function personnes(lignes) {
  const l = [];
  let ouvert = false;
  for (const brut of lignes) {
    // Le caractère invisible U+2060 précède chaque nom.
    const marque = brut.includes('\u2060'), t = brut.replace(/\u2060/g, '').trim();
    if (!t) continue;
    if (marque) { l.push(t); ouvert = true; }
    else if (POLITESSE.test(t)) ouvert = false;
    else if (ouvert) l[l.length - 1] += ' ' + t;
    else { l.push(t); ouvert = true; }
  }
  return l.map(n => {
    let x = n.split(' , ')[0].replace(/\s+,.*$/, '');
    while (CIVILITE.test(x)) x = x.replace(CIVILITE, '');
    return x.replace(/\s+/g, ' ').trim();
  }).filter(x => !VIDE.test(x));
}

export function lireOnu(bbox, noms) {
  const codes = new Map(noms.flatMap(c => [c.name.common, c.name.official].filter(Boolean).map(n => [norm(n), c.cca3])));
  for (const [k, v] of Object.entries(ALIAS)) codes.set(k, v);
  const pays = {}, inconnus = [];
  const date = bbox.match(/>(\d{2})\/(\d{2})\/(\d{4})</);
  for (const page of bbox.split('<page ').slice(1)) {
    // Mot à mot : les lignes de « pdftotext » débordent parfois d'une colonne sur l'autre.
    const tous = [...page.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)"[^>]*>([^<]*)<\/word>/g)]
      .map(([, x, y, t]) => ({ x: +x, y: +y, t: t.replace(/&\w+;/g, e => ENTITES[e] ?? e) })).sort((a, b) => a.y - b.y || a.x - b.x);
    const colonneDe = x => x < 175 ? 0 : x < 307 ? 1 : x < 440 ? 2 : 3;
    const lignes = [];
    for (const m of tous) {
      const c = colonneDe(m.x), l = lignes.findLast(l => l.c === c && Math.abs(l.y - m.y) < 3);
      l ? l.mots.push(m) : lignes.push({ c, x: m.x, y: m.y, mots: [m] });
    }
    for (const l of lignes) l.t = l.mots.sort((a, b) => a.x - b.x).map(m => m.t).join(' ');
    const debuts = lignes.filter(l => l.c === 0 && l.t === 'COUNTRY').map(l => l.y);
    debuts.forEach((haut, i) => {
      const bloc = lignes.filter(l => l.y > haut + 5 && l.y < (debuts[i + 1] ?? 1e9) - 5);
      const titres = bloc.find(l => l.t === 'Full Title')?.y, dates = bloc.find(l => l.t.startsWith('Date of'))?.y;
      if (!titres || !dates) return;
      const nom = bloc.filter(l => l.c === 0 && !/^(Full Title|Date of|Appointment)/.test(l.t) && l.y < bloc.find(x => x.t.startsWith('Date of'))?.y - 3).map(l => l.t).join(' ').replace(/\*/g, '').trim();
      const id = codes.get(norm(nom));
      if (!id) { inconnus.push(nom); return; }
      const colonne = c => ({
        noms: personnes(bloc.filter(l => l.c === c && l.y < titres - 3).map(l => l.t)),
        titre: bloc.filter(l => l.c === c && l.y >= titres - 3 && l.y < dates - 3).map(l => l.t).join(' '),
      });
      pays[id] = { etat: colonne(1), gouvernement: colonne(2) };
    });
  }
  return { date: date && `${date[3]}-${date[2]}-${date[1]}`, pays, inconnus };
}

// Deux écritures d'un même nom (ordre, accents, transcription) doivent se reconnaître.
function distance(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] !== b[j - 1]));
    l = n;
  }
  return l[b.length];
}
const proches = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && distance(a, b) <= (Math.max(a.length, b.length) >= 11 ? 3 : Math.max(a.length, b.length) >= 7 ? 2 : 1));
const NEUTRES = new Set(['king', 'queen', 'roi', 'reine', 'the', 'sheikh', 'cheikh', 'sultan', 'prince', 'emir', 'amir', 'le', 'la', 'de', 'bin', 'ben', 'ibn', 'von', 'van', 'del', 'los', 'mohamed', 'mohammed', 'muhammad']);
// Prénoms royaux traduits d'une langue à l'autre.
const EQUIVALENTS = { felipe: 'philippe', bongbong: 'ferdinand', andy: 'andrew' };
const mots = n => { const m = norm(n).split(' ').map(x => EQUIVALENTS[x] ?? x).filter(x => x.length > 1 && !NEUTRES.has(x)); return m.length ? m : norm(n).split(' '); };
export function memePersonne(a, b) {
  const x = [...new Set(mots(a))], y = [...new Set(mots(b))], [court, long] = x.length <= y.length ? [x, y] : [y, x];
  // « Allamaye » et « Allah-Maye » : le même nom, coupé autrement.
  if (distance(x.join(''), y.join('')) <= 1) return true;
  const communs = court.filter(m => long.some(n => proches(m, n)));
  if (communs.length >= Math.min(2, court.length)) return true;
  // Un même nom de famille et une même initiale pour le reste : « Sam » et « Samuel ».
  return communs.length === 1 && communs[0].length >= 5
    && court.filter(m => m !== communs[0]).some(m => long.some(n => !proches(n, communs[0]) && n[0] === m[0]));
}

// Bloc « Données générales » d'une fiche France Diplomatie : ce qu'elle dit de chaque fonction.
export function lireDiplomatie(page) {
  const t = page.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
    .replace(/&#0?39;|&rsquo;/g, '’').replace(/\s+/g, ' ');
  const debut = t.indexOf('Données générales'), fin = t.indexOf('Données géographiques', debut);
  const out = { etat: '', gouvernement: '' };
  if (debut < 0 || fin < 0) return out;
  const bloc = t.slice(debut, fin);
  const etiquettes = [...bloc.matchAll(/(?:Chef(?:fe)? (?:de l[’']État|du [Gg]ouvernement|de [Gg]ouvernement)|Premi(?:er|ère) [Mm]inistre|Président[e]?|Roi|Reine|Empereur|Émir|Sultan)[^:]{0,70}:/g)];
  etiquettes.forEach((m, i) => {
    const valeur = ' ' + bloc.slice(m.index + m[0].length, etiquettes[i + 1]?.index ?? bloc.length);
    const gouvernement = /gouvernement|ministre/i.test(m[0]), etat = /État|Président|Roi|Reine|Empereur|Émir|Sultan/.test(m[0]) && !/^(Premi)/.test(m[0]);
    if (gouvernement) out.gouvernement += valeur;
    if (etat) out.etat += valeur;
  });
  return out;
}
export function cite(texte, nom) {
  const dits = norm(texte).split(' '), attendus = mots(nom);
  return attendus.filter(m => dits.some(d => proches(m, EQUIVALENTS[d] ?? d))).length >= Math.min(2, attendus.length);
}

// Compare un titulaire aux deux sources officielles. « diplo » : ce que la fiche française dit de la fonction.
// Le nom affiché ne change pas : ces sources retardent parfois (un démissionnaire y figure encore).
// Elles confirment, ou le désaccord est signalé avec le nom qu'elles donnent.
const GENERIQUE = /^(Deux |Présidence |Conseil |Vacant)/;
export function recouperDirigeant(actuel, onu, diplo) {
  if (!actuel) return actuel;
  const { conf, onu: _, dit, ...x } = actuel;
  if (GENERIQUE.test(x.nom)) return x;
  const noms = x.nom.split(/, | et /), parOnu = noms.some(a => onu.noms.some(b => memePersonne(a, b)));
  const parDiplo = !!diplo && noms.some(a => cite(diplo, a));
  if (parOnu) return { ...x, conf: parDiplo ? 'ONU et France Diplomatie' : 'ONU' };
  if (parDiplo) return { ...x, conf: 'France Diplomatie' };
  if (!onu.noms.length) return x;
  return { ...x, onu: onu.noms.join(' et '), ...diplo && onu.noms.some(n => cite(diplo, n)) && { dit: true } };
}

// Date de la dernière présidentielle, d'après la « List of next general elections » de Wikipédia.
export function lireElections(texte, noms, aujourdhui = new Date(), articles = {}) {
  const codes = new Map(noms.flatMap(c => [c.name.common, c.name.official].filter(Boolean).map(n => [norm(n), c.cca3])));
  for (const [k, v] of [...Object.entries(ALIAS), [norm('Czech Republic'), 'CZE'], [norm('Turkey'), 'TUR']]) codes.set(k, v);
  const annees = {};
  for (const ligne of texte.split(/\n\|-[^\n]*/)) {
    const pays = ligne.match(/\{\{flag(?:country|u)?\s*\|\s*([^|}]+)/i)?.[1];
    const id = pays && codes.get(norm(pays));
    if (!id) continue;
    // Une case par colonne ; une case élargie en occupe plusieurs.
    const cases = ligne.slice(ligne.search(/\{\{flag/i)).split(/\n\s*\||\|\|/)
      .flatMap(c => Array(+(c.match(/colspan\s*=\s*"?(\d)/)?.[1] ?? 1)).fill(c));
    // Colonnes : pays, législatives (mandat, dernière, prochaine), puis présidentielle de même.
    const date = cases[5]?.match(/\{\{dts\|([^}]*?(\d{4})[^}]*)\}\}/i);
    const jour = date && new Date(`${date[1].split('|')[0]} 12:00 UTC`);
    if (jour && !Number.isNaN(+jour) && jour <= aujourdhui) {
      annees[id] = jour.toISOString().slice(0, 10);
      const article = cases[5].match(/\[\[([^\]|#]+)\|\s*\{\{dts/i)?.[1];
      if (article) articles[id] = article.trim();
    }
  }
  return annees;
}

// Parti actuel d'après l'encadré d'une biographie Wikipédia : titre de l'article du parti, ou « Independent ».
export function partiEncadre(texte) {
  const t = texte.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{(?:efn|refn|sfn)[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}/gi, '');
  const champ = t.match(/\n\s*\|\s*party\s*=([\s\S]*?)(?=\n\s*\|\s*[a-z_0-9 ]+=|\n\}\})/i)?.[1];
  if (!champ) return null;
  // La ligne « à ce jour », sinon la première qui n'est pas close par une année de fin.
  const lignes = champ.split(/<br\s*\/?>|\n\s*\*|\{\{(?:plainlist|ubl|unbulleted list)\s*\|/i).filter(l => /\[\[|independent/i.test(l));
  const actuelle = lignes.find(l => /present/i.test(l)) ?? lignes.find(l => !/(?:–|—|-|ndash\}\})\s*\d{4}/.test(l));
  if (!actuelle) return null;
  const lien = actuelle.match(/\[\[([^\]|#]+)/)?.[1]?.trim();
  if (/^\W*independent/i.test(actuelle) || /^Independent (politician|\()/i.test(lien ?? '')) return 'Independent';
  return lien ?? null;
}

// Vainqueur d'après l'encadré d'un article d'élection : les articles et noms cités dans « after_election ».
export function vainqueur(texte) {
  const champ = texte.match(/\n\s*\|\s*after_election\s*=([^\n]*(?:\n(?!\s*\||\}\})[^\n]*)*)/i)?.[1];
  if (!champ) return [];
  const sans = champ.replace(/<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '');
  const liens = [...sans.matchAll(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g)].flatMap(m => [m[1], m[2]]).filter(Boolean);
  return (liens.length ? liens : [sans.replace(/\{\{[^|{}]*\|/g, ' ').replace(/[{}'[\]]|<[^>]*>/g, ' ')]).map(n => n.trim()).filter(Boolean);
}
