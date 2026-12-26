// Recoupement des chiffres de la Banque mondiale avec ceux du FMI (Perspectives de l'économie mondiale).
export function lireSdmx(xml) {
  const series = {};
  for (const s of xml.matchAll(/<Series\b([^>]*)>([\s\S]*?)<\/Series>/g)) {
    const attr = (bloc, nom) => bloc.match(new RegExp(`\\b${nom}="([^"]*)"`))?.[1];
    const id = attr(s[1], 'COUNTRY'), indicateur = attr(s[1], 'INDICATOR');
    if (!id || !indicateur) continue;
    for (const o of s[2].matchAll(/<Obs\b([^>]*)\/?>/g)) {
      const an = attr(o[1], 'TIME_PERIOD'), v = Number(attr(o[1], 'OBS_VALUE') ?? NaN);
      if (an && Number.isFinite(v)) ((series[indicateur] ??= {})[id === 'KOS' ? 'UNK' : id] ??= {})[an] = v;
    }
  }
  return series;
}

// Deux chiffres concordent à un point près, ou à 15 % près pour les valeurs élevées.
export const concordent = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(a) * .15);

// Rend la donnée à afficher (ou rien si les deux sources se contredisent) et, le cas échéant, l'écart.
export function recouper(donnee, fmi = {}, anneeCourante) {
  if (!donnee) return { donnee };
  const autre = fmi[donnee.an], estimation = fmi[anneeCourante];
  if (autre !== undefined && !concordent(donnee.v, autre)) return { ecart: { an: donnee.an, banque: donnee.v, fmi: autre } };
  return { donnee: { v: donnee.v, an: donnee.an, recoupe: autre !== undefined,
    ...estimation !== undefined && +donnee.an < anneeCourante && { estimation: { v: estimation, an: String(anneeCourante) } } } };
}

// Dette publique : FMI pour tous les pays, contrôlée par Eurostat (dette au sens de Maastricht) dans l'Union.
const EUROSTAT = { AT: 'AUT', BE: 'BEL', BG: 'BGR', HR: 'HRV', CY: 'CYP', CZ: 'CZE', DK: 'DNK', EE: 'EST', FI: 'FIN', FR: 'FRA', DE: 'DEU',
  EL: 'GRC', HU: 'HUN', IE: 'IRL', IT: 'ITA', LV: 'LVA', LT: 'LTU', LU: 'LUX', MT: 'MLT', NL: 'NLD', PL: 'POL', PT: 'PRT', RO: 'ROU',
  SK: 'SVK', SI: 'SVN', ES: 'ESP', SE: 'SWE' };
export function lireEurostat(json) {
  const rangs = json.dimension.geo.category.index;
  return Object.fromEntries(Object.entries(rangs).flatMap(([geo, i]) =>
    EUROSTAT[geo] && json.value[i] !== undefined ? [[EUROSTAT[geo], json.value[i]]] : []));
}
export function dette(serie = {}, eurostat, an) {
  const v = serie[an];
  if (v === undefined) return {};
  if (eurostat !== undefined && Math.abs(v - eurostat) > 5) return { ecart: { an: String(an), fmi: v, eurostat } };
  return { donnee: { v: eurostat ?? v, an: String(an), recoupe: eurostat !== undefined } };
}
