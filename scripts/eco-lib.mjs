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
