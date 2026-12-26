// Lecture du tableau « List of current heads of state and government » (Wikipédia en anglais).
const ALIAS = { 'democratic republic of the congo': 'COD', 'dr congo': 'COD', 'republic of the congo': 'COG', 'ivory coast': 'CIV',
  'czech republic': 'CZE', 'czechia': 'CZE', 'the gambia': 'GMB', 'gambia': 'GMB', 'cape verde': 'CPV', 'east timor': 'TLS', 'timor leste': 'TLS',
  'eswatini': 'SWZ', 'vatican city': 'VAT', 'holy see': 'VAT', 'micronesia': 'FSM', 'federated states of micronesia': 'FSM', 'the bahamas': 'BHS',
  'turkiye': 'TUR', 'turkey': 'TUR', 'state of palestine': 'PSE', 'palestine': 'PSE', 'georgia country': 'GEO', 'kingdom of the netherlands': 'NLD',
  'bosnia and herzegovina': 'BIH', 'netherlands': 'NLD', 'san marino': 'SMR' };
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();

const CHEF_GOUV = /^(acting |interim |transitional |caretaker )?(prime minister|premier|chancellor|federal chancellor|president of the government|president of the council of ministers|chairman of the council of ministers|chairman of the cabinet|taoiseach|minister of state|minister[- ]president|chief minister)/i;
const CHEF_ETAT = /^(acting |interim |transitional )?(president|co-president|king|queen|emperor|sultan|emir|amir|supreme leader|monarch|prince|sovereign prince|grand duke|pope|co-prince|episcopal co-prince|french co-prince|captain regent|yang di-pertuan|o le ao|head of state|chairman of the (presidential|transitional|sovereignty)|leader of the)/i;
const TITRES = [[/prime minister|^premier|chief minister/i, 'Premier ministre'], [/president of the government/i, 'président du gouvernement'],
  [/president of the council of ministers/i, 'président du Conseil des ministres'], [/chancellor/i, 'chancelier'], [/^(acting |interim |transitional )?president/i, 'président'],
  [/^king/i, 'roi'], [/^queen/i, 'reine'], [/emperor/i, 'empereur'], [/sultan/i, 'sultan'], [/emir|amir/i, 'émir'], [/grand duke/i, 'grand-duc'],
  [/co-prince/i, 'coprince'], [/prince/i, 'prince'], [/pope/i, 'pape'], [/supreme leader/i, 'Guide suprême'], [/chairman/i, 'président du conseil'], [/captain regent/i, 'capitaine-régent'], [/taoiseach/i, 'Premier ministre'], [/minister of state/i, 'ministre d’État'], [/o le ao|head of state/i, 'chef de l’État']];
export const titreFr = t => {
  const f = TITRES.find(([re]) => re.test(t))?.[1] ?? t;
  return /^(acting|interim)/i.test(t) ? `${f} par intérim` : f;
};

const nettoyer = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '')
  .replace(/\{\{(efn|refn|sfn|cite)[^{}]*(\{\{[^{}]*\}\}[^{}]*)*\}\}/gi, '').replace(/<\/?[a-z]+[^>]*>/gi, '');
// « [[lien|Fonction]] – [[lien|Nom]] », avec ou sans liens.
const PAIRE = /(?:\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]|([A-Z][A-Za-z' -]+?))[\s}]*–[\s{]*(?:\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|([^\n|{}\[\]<]+))/g;

export function lireTableau(texte, noms) {
  const codes = new Map(noms.map(c => [norm(c.name.common), c.cca3]));
  for (const [k, v] of Object.entries(ALIAS)) codes.set(k, v);
  // Le premier tableau couvre les membres de l'ONU ; les suivants, les États partiellement reconnus.
  const tableaux = nettoyer(texte).split('{|class="wikitable sortable').slice(1).map(t => t.slice(0, t.indexOf('\n|}')));
  if (!tableaux.length) throw new Error('Wikipédia : tableau introuvable');
  const out = {};
  for (const tableau of tableaux) {
    const dejaLus = new Set(Object.keys(out));
    let id = null;
    for (const ligne of tableau.split(/\n\|-/)) {
      if (/!(?:[^\n|]*?)scope="?row"?/.test(ligne)) {
        const pays = ligne.match(/!(?:[^\n|]*?)scope="?row"?[^\n]*?\{\{flag(?:country)?\|([^}|]+)/i);
        // « flagdeco » signale un gouvernement concurrent, qu'on écarte.
        id = pays && !ligne.includes('{{flagdeco') ? codes.get(norm(pays[1])) ?? null : null;
      }
      if (!id || dejaLus.has(id)) continue;
      for (const m of ligne.matchAll(PAIRE)) {
        const fonction = (m[1] ?? m[2]).trim(), page = m[3]?.trim(), nom = (m[4] ?? m[3] ?? m[5]).replace(/'{2,}/g, '').trim();
        const role = CHEF_GOUV.test(fonction) ? 'gouvernement' : CHEF_ETAT.test(fonction) ? 'etat' : null;
        if (!role || !nom) continue;
        const x = ((out[id] ??= {})[role] ??= []);
        const colonnesFusionnees = /colspan="?2/.test(ligne.slice(0, m.index).split('\n').at(-1));
        // Plusieurs titulaires d'une même fonction (coprinces, présidence collégiale) : on les garde.
        if (!x.length || (x[0].fonction.replace(/.*co-prince.*/i, 'coprince') === fonction.replace(/.*co-prince.*/i, 'coprince') && !x.some(y => y.nom === nom)))
          x.push({ fonction, page, nom, fusion: colonnesFusionnees });
      }
    }
  }
  // Une seule personne sur les deux colonnes : elle dirige aussi le gouvernement.
  for (const r of Object.values(out)) if (!r.gouvernement && r.etat?.[0].fusion) r.gouvernement = r.etat;
  return out;
}
