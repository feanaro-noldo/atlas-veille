// La fiche de France Diplomatie fait référence pour la fête nationale et la capitale, Wikipédia comble les trous.
// Écarts vérifiés le 26/12/2026 où la fiche n'est pas suivie.
const IGNOREES = {
  CAN: 'la page relevée est celle du Québec',
  OMN: 'la fête est passée au 20 novembre en 2025 (décret royal 15/2025)',
  LBY: 'la fiche écrit « 24 juillet » pour l’indépendance, fêtée le 24 décembre',
};
const HISTOIRES = {
  JPN: 'Anniversaire de l’Empereur régnant.',
  KOR: 'Fête de la fondation nationale : fondation du royaume de Joseon, en 2333 av. J.-C.',
  SYC: '1976 : indépendance vis-à-vis du Royaume-Uni.',
};
const CAPITALES = { GNQ: 'Ciudad de la Paz', SWZ: 'Mbabané' };

export function appliquer(pays, diplo) {
  for (const [id, p] of Object.entries(pays)) {
    if (CAPITALES[id]) p.capitale = CAPITALES[id];
    delete p.feteSource;
    const x = diplo[id];
    if (!x?.jours || IGNOREES[id] || !p.onu) continue;
    if (!x.jours.includes(p.fete)) {
      p.fete = x.jours[0];
      // Sans texte vérifié, on reprend la précision donnée entre parenthèses par la fiche.
      const precision = x.fete.match(/\(([^()]{4,120})\)/)?.[1];
      p.histoire = HISTOIRES[id] ?? (precision && `${precision[0].toUpperCase()}${precision.slice(1)}.`);
      if (!p.histoire) delete p.histoire;
    }
    p.feteSource = 'France Diplomatie';
  }
  return pays;
}
