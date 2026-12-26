const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, notation: 'compact', compactDisplay: 'long' });
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const mouvement = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => innerWidth < 700;
const ICONES = { 'Conflit armé': '✕', 'Catastrophe naturelle': '▲', 'Accident ou catastrophe industrielle': '✱', 'Crise sanitaire': '✚',
  'Attentat et violences': '!', 'Mouvement social': '≋', 'Crise politique': '↯', 'Crise diplomatique': '≠', 'Cyberattaque': '#',
  'Libertés et presse': '✎', 'Élections': '✓', 'Loi et institutions': '§', 'Accord et diplomatie': '⇄', 'Économie': '€', 'Science, climat et culture': '✦' };
const COULEURS = { rouge: ['#ff3b4e', 'Grave : morts, catastrophes'], jaune: ['#ffd23f', 'Tensions : crises, mouvements'],
  bleu: ['#4d94ff', 'À connaître : élections, lois, accords'], vert: ['#4ade80', 'Science, climat, culture'] };
// Pays sans poste de chef de gouvernement distinct.
const SANS_POSTE = ['VEN', 'SYR', 'SMR', 'VAT'];
const quand = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const jour = (d = new Date()) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateFete = f => new Date(2024, +f.slice(0, 2) - 1, +f.slice(3)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
// « président de la République française » devient « président », sans tronquer « président du gouvernement ».
const titreCourt = f => {
  const t = f.replace(/^liste des Premiers ministres.*/i, 'Premier ministre').replace(/premier ou première ministre/i, 'Premier ministre').replace(' ou reine', '');
  return t.match(/^(président du (gouvernement|conseil des ministres|conseil)|chef du gouvernement|chef de l['’]exécutif|président, chef du gouvernement|prince héritier et Premier ministre)/i)?.[0]
    ?? t.replace(/ (de la |de l'|de l’|des |du |de |d'|d’).*$/, '');
};

(async () => {
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const chargerActus = () => fetch('data/actus.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  let actus;
  const [geo, pays, alliances, dyn] = await Promise.all([
    json('data/frontieres.geojson'), json('data/pays.json'), json('data/alliances.json'),
    json('data/dynamique.json').catch(() => ({ pays: {} })),
  ]);
  actus = await chargerActus();
  const charge = { t: Date.now() };

  // Rangs mondiaux calculés parmi les États membres de l'ONU.
  const rangs = valeur => {
    const l = Object.keys(pays).filter(id => pays[id].onu).map(id => [id, valeur(dyn.pays[id] ?? {})]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    return new Map(l.map(([id], i) => [id, i + 1]));
  };
  const parHab = d => d.pib && d.population ? d.pib.v / d.population.v : 0;
  const rangPib = rangs(d => d.pib?.v), rangHab = rangs(parHab), rangPop = rangs(d => d.population?.v);

  const reperes = new Map(geo.features.filter(f => pays[f.properties.id]).map(f => [f.properties.id, [f.properties.x, f.properties.y]]));
  const point = id => reperes.get(id) ?? [pays[id].lng, pays[id].lat];
  const collection = features => ({ type: 'FeatureCollection', features });
  const ligne = (coordinates, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates } });
  const pas = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const grille = collection([
    ...pas(-180, 160, 17).map(x => ligne(pas(-80, 80, 32).map(y => [x, y]))),
    ...pas(-60, 60, 6).map(y => ligne(pas(-180, 180, 72).map(x => [x, y]))),
  ]);
  const petits = collection(Object.entries(pays).filter(([, p]) => p.superficie < 3000)
    .map(([id, p]) => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })));

  const map = new maplibregl.Map({
    container: 'globe', center: [8, 28], zoom: mobile() ? 1.3 : 2, maxZoom: 9,
    attributionControl: { compact: true, customAttribution: 'Natural Earth' }, dragRotate: false,
    style: {
      version: 8, projection: { type: 'globe' },
      sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, .9, 5, 0] },
      sources: { pays: { type: 'geojson', data: geo }, petits: { type: 'geojson', data: petits },
        grille: { type: 'geojson', data: grille }, liens: { type: 'geojson', data: collection([]) } },
      layers: [
        { id: 'mer', type: 'background', paint: { 'background-color': '#041322' } },
        { id: 'grille', type: 'line', source: 'grille', paint: { 'line-color': '#4fe3f2', 'line-opacity': .13, 'line-width': .6 } },
        { id: 'terres', type: 'fill', source: 'pays', paint: { 'fill-color': '#17455f' } },
        { id: 'teinte', type: 'fill', source: 'pays', filter: ['==', ['get', 'id'], '-'], paint: { 'fill-color': '#ffb02e', 'fill-opacity': .3 } },
        { id: 'membres', type: 'fill', source: 'pays', filter: ['==', ['get', 'id'], '-'], paint: { 'fill-color': '#e0c060', 'fill-opacity': .6 } },
        { id: 'choisi', type: 'fill', source: 'pays', filter: ['==', ['get', 'id'], '-'], paint: { 'fill-color': '#4fe3f2', 'fill-opacity': .4 } },
        { id: 'frontieres', type: 'line', source: 'pays', paint: { 'line-color': '#4fe3f2', 'line-opacity': .7, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 6, 1.4] } },
        { id: 'liens', type: 'line', source: 'liens', paint: { 'line-color': ['get', 'couleur'], 'line-width': 1.5, 'line-dasharray': [2, 2] } },
        { id: 'petits', type: 'circle', source: 'petits', minzoom: 2.5, paint: { 'circle-radius': 5, 'circle-color': '#17455f', 'circle-stroke-color': '#4fe3f2', 'circle-stroke-width': 1.5 } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation();

  /* ---------- Repères et étiquettes ---------- */
  const etiquettes = geo.features.filter(f => pays[f.properties.id]).sort((a, b) => a.properties.z - b.properties.z).map(f => {
    const el = document.createElement('div');
    el.className = 'etiquette';
    el.textContent = pays[f.properties.id].nom;
    return { p: f.properties, el, m: new maplibregl.Marker({ element: el, opacityWhenCovered: '0' }).setLngLat([f.properties.x, f.properties.y]) };
  });
  let marques = [];
  const masquees = new Set();
  const devant = ll => map.getCenter().distanceTo(new maplibregl.LngLat(...ll)) < 8e6;
  const chevauche = (b, l) => l.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  function placer() {
    const z = map.getZoom(), pris = [], nommes = [];
    for (const r of marques) {
      const vu = devant(r.ll) && (r.niveau !== 1 || z >= 2.5);
      if (vu) r.m.addTo(map); else r.m.remove();
      if (!vu) continue;
      const pt = map.project(r.ll);
      pris.push([pt.x - 12, pt.y - 12, pt.x + 12, pt.y + 12]);
      const b = r.el.querySelector('b');
      if (!b) continue;
      const l = b.textContent.length * 4, boite = [pt.x - l, pt.y + 12, pt.x + l, pt.y + 26];
      b.hidden = chevauche(boite, nommes);
      if (!b.hidden) { nommes.push(boite); pris.push(boite); }
    }
    const marquesIds = new Set(marques.filter(r => r.niveau !== 1).map(r => r.id));
    for (const e of etiquettes) {
      const pt = map.project([e.p.x, e.p.y]), l = e.el.textContent.length * 4;
      const boite = [pt.x - l, pt.y - 8, pt.x + l, pt.y + 8];
      const vu = e.p.z <= z + 1.3 && !marquesIds.has(e.p.id) && devant([e.p.x, e.p.y])
        && pt.x > 0 && pt.y > 0 && pt.x < innerWidth && pt.y < innerHeight && !chevauche(boite, pris);
      if (vu) { pris.push(boite); e.m.addTo(map); } else e.m.remove();
    }
  }
  map.on('moveend', placer);

  // Notification de chaque pays, après filtre des couleurs masquées.
  const notif = id => {
    const a = actus?.alertes?.[id];
    return a && [a, ...a.autres ?? []].find(x => !masquees.has(x.couleur));
  };
  const ordre = { rouge: 4, jaune: 3, bleu: 2, vert: 1 };
  const alertesTriees = () => Object.keys(actus?.alertes ?? {}).filter(id => pays[id] && notif(id)).map(id => [id, notif(id)])
    .sort((a, b) => ordre[b[1].couleur] - ordre[a[1].couleur] || b[1].niveau - a[1].niveau || b[1].medias - a[1].medias);
  const fetesDans = n => {
    const jours = Array.from({ length: n }, (_, i) => jour(new Date(Date.now() + i * 864e5)));
    return Object.keys(pays).filter(id => pays[id].onu && jours.includes(pays[id].fete))
      .sort((a, b) => jours.indexOf(pays[a].fete) - jours.indexOf(pays[b].fete));
  };
  function marquer(id, niveau, icone, classe, libelle, decalage = [0, 0]) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `repere ${classe}`;
    el.setAttribute('aria-label', `${pays[id].nom} : ${libelle}`);
    el.innerHTML = `<i>${icone}</i>${niveau === 1 ? '' : `<b>${esc(pays[id].nom)}</b>`}`;
    el.onclick = e => { e.stopPropagation(); aller(id); };
    return { id, niveau, el, ll: point(id), m: new maplibregl.Marker({ element: el, offset: decalage, opacityWhenCovered: '0' }).setLngLat(point(id)) };
  }
  // Fête nationale : confettis, à côté de la notification s'il y en a une.
  function confettis(id) {
    const r = marquer(id, 0, '★', 'fete', 'fête nationale', notif(id) ? [0, -34] : [0, 0]);
    r.el.insertAdjacentHTML('beforeend', Array.from({ length: 12 }, (_, i) =>
      `<u style="--a:${i * 30}deg;--t:${['#ff3b4e', '#ffd23f', '#4d94ff', '#4ade80', '#ff8ad8'][i % 5]};--d:${(i % 4) * .2}s"></u>`).join(''));
    return r;
  }
  function dessinerAlertes() {
    marques.forEach(r => r.m.remove());
    const l = alertesTriees();
    marques = [
      ...l.map(([id, a]) => marquer(id, a.niveau, ICONES[a.theme] ?? '!', `n${a.niveau} ${a.couleur}`, a.theme)),
      ...fetesDans(1).map(confettis),
    ];
    const forts = l.filter(([, a]) => a.niveau > 1);
    map.setFilter('teinte', ['in', ['get', 'id'], ['literal', forts.map(x => x[0])]]);
    map.setPaintProperty('teinte', 'fill-color', forts.length
      ? ['match', ['get', 'id'], ...forts.flatMap(([id, a]) => [id, COULEURS[a.couleur][0]]), '#ffd23f'] : '#ffd23f');
    // Deux pays liés par au moins deux titres communs sur le même thème.
    const liens = [];
    forts.forEach(([a, x], i) => forts.slice(i + 1).forEach(([b, y]) => {
      if (x.theme !== y.theme) return;
      if (actus.articles.filter(t => t.theme === x.theme && t.pays.includes(a) && t.pays.includes(b)).length < 2) return;
      const [p, q] = [point(a), point(b)];
      liens.push(ligne(pas(0, 1, 30).map(k => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]), { couleur: COULEURS[x.couleur][0] }));
    }));
    map.getSource('liens').setData(collection(liens));
    $('#fil').textContent = `Alertes ${l.length}`;
    placer();
  }
  map.on('load', dessinerAlertes);

  /* ---------- Fenêtre ---------- */
  const fiche = $('#fiche'), entete = $('#entete'), onglets = $('#onglets'), corps = $('#corps'), reticule = $('#reticule');
  let choisi = null;
  function suivreReticule() {
    if (!choisi) return;
    const pt = map.project(choisi.ll);
    reticule.style.left = pt.x + 'px';
    reticule.style.top = pt.y + 'px';
  }
  map.on('move', suivreReticule);
  function fermer() {
    fiche.hidden = reticule.hidden = true;
    fiche.classList.remove('plein');
    choisi = null;
    map.setFilter('choisi', ['==', ['get', 'id'], '-']);
  }
  fiche.querySelector('.fermer').onclick = fermer;
  // Tirer l'en-tête vers le haut agrandit, vers le bas réduit puis ferme.
  let depart = null;
  fiche.querySelector('.tete').addEventListener('pointerdown', e => { if (!e.target.closest('button')) { e.preventDefault(); depart = e.clientY; } });
  addEventListener('pointercancel', () => { depart = null; });
  addEventListener('pointerup', e => {
    if (depart === null) return;
    const d = e.clientY - depart;
    depart = null;
    if (d < -40) fiche.classList.add('plein');
    else if (d > 40) fiche.classList.contains('plein') ? fiche.classList.remove('plein') : fermer();
  });
  function afficher(tete, vues, active) {
    entete.innerHTML = tete;
    onglets.hidden = vues.length < 2;
    onglets.innerHTML = vues.map(([n], i) => `<button type="button" role="tab" data-i="${i}">${n}</button>`).join('');
    const choisir = i => {
      onglets.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-selected', k === i));
      corps.innerHTML = vues[i][1];
      corps.scrollTop = 0;
      corps.querySelectorAll('[data-id]').forEach(b => b.onclick = () => aller(b.dataset.id));
    };
    onglets.querySelectorAll('button').forEach(b => b.onclick = () => choisir(+b.dataset.i));
    choisir(active);
    fiche.hidden = false;
  }

  const sur = a => /^https?:\/\//.test(a.lien);
  const article = a => `<li><a href="${esc(a.lien)}" target="_blank" rel="noopener noreferrer">${esc(a.titre)}<small>${esc(a.source)} · ${quand(a.date)} ↗</small></a></li>`;
  const liste = (l, n = 3) => `<ul class="articles">${l.slice(0, n).map(article).join('')}</ul>${l.length > n
    ? `<details><summary>Voir ${l.length - n} autre${l.length - n > 1 ? 's' : ''} titre${l.length - n > 1 ? 's' : ''}</summary><ul class="articles">${l.slice(n).map(article).join('')}</ul></details>` : ''}`;
  const analysesDe = id => (actus?.analyses ?? []).filter(a => a.pays.includes(id) && sur(a)).slice(0, 12);
  const fond = l => l.length ? `<div class="fond"><h4>Pour comprendre</h4><ul class="articles">${l.map(article).join('')}</ul></div>` : '';
  // Un titre par sujet, en français de préférence ; les autres se déplient.
  const enFrancais = a => ['Le Monde', 'France 24', 'GDACS'].includes(a.source) ? 1 : 0;
  function vueActus(id) {
    const l = (actus?.articles ?? []).filter(a => a.pays.includes(id) && sur(a));
    const analyses = analysesDe(id), placees = new Set();
    const a = actus?.alertes?.[id];
    const themes = a ? [a, ...a.autres ?? []] : [];
    const chaud = notif(id)?.theme;
    const groupes = l.reduce((m, x) => m.set(x.theme ?? 'Autres titres', [...m.get(x.theme ?? 'Autres titres') ?? [], x]), new Map());
    const rang = t => {
      if (t === chaud) return 0;
      if (t === 'Rappels et histoire') return 8;
      const c = themes.find(x => x.theme === t)?.couleur;
      return c ? 6 - ordre[c] : 7;
    };
    const blocs = [...groupes].sort((x, y) => rang(x[0]) - rang(y[0])).map(([t, g]) => {
      const c = themes.find(x => x.theme === t)?.couleur;
      const tries = [...g].sort((x, y) => enFrancais(y) - enFrancais(x) || y.date - x.date);
      const liees = analyses.filter(x => x.theme === t && !placees.has(x.lien)).slice(0, 2);
      liees.forEach(x => placees.add(x.lien));
      const medias = new Set(g.map(x => x.source)).size;
      return `<h3${c ? ` class="${c}"` : ''}>${esc(t)}${medias > 1 ? ` · ${medias} médias` : ''}</h3>${liste(tries, 1)}${fond(liees)}`;
    });
    if (!l.length) blocs.push(`<p class="source">${actus ? 'Aucun titre sur ce pays depuis 48 h.' : 'Actualités indisponibles.'}</p>`);
    blocs.push(fond(analyses.filter(x => !placees.has(x.lien)).slice(0, placees.size ? 1 : 2)));
    return blocs.join('');
  }
  function vueAnalyses(id) {
    const l = analysesDe(id);
    return l.length ? liste(l, 8) : '<p class="source">Aucune analyse sur ce pays pour le moment. Elles s’accumulent au fil des collectes.</p>';
  }
  function vuePays(id) {
    const p = pays[id], d = dyn.pays[id] ?? {};
    const rang = (m, t) => m.has(id) ? ` · ${m.get(id) === 1 ? '1er' : m.get(id) + 'e'} ${t}` : '';
    const chef = x => x && `${esc(x.nom)}<br><small>${esc([x.fonction && titreCourt(x.fonction), x.parti].filter(Boolean).join(' · '))}</small>`;
    const lignes = [['Régime', esc(p.regime ?? '')]];
    const { etat: e, gouvernement: g } = d;
    if (e && g && e.nom === g.nom) lignes.push(["Chef de l'État et du gouv.", chef({ ...e, parti: e.parti ?? g.parti })]);
    else {
      if (e || p.onu) lignes.push(["Chef de l'État", chef(e) || '<small>donnée manquante</small>']);
      if (g || p.onu) lignes.push(['Chef du gouv.', chef(g) || `<small>${SANS_POSTE.includes(id) ? 'pas de poste distinct' : 'donnée manquante'}</small>`]);
    }
    if (d.parlement) lignes.push(['Parlement', esc(d.parlement)]);
    if (d.population) lignes.push(['Population', `${(d.population.v < 1e6 ? entier : nf).format(d.population.v)} <small>(${esc(d.population.an)})${rang(rangPop, 'rang')}</small>`]);
    if (d.pib) lignes.push(['PIB', `${entier.format(d.pib.v / 1e9)} milliards $ <small>(${esc(d.pib.an)})${rang(rangPib, 'mondial')}</small>`]);
    if (parHab(d)) lignes.push(['PIB par hab.', `${entier.format(parHab(d))} $ <small>${rang(rangHab, 'mondial').slice(3)}</small>`]);
    lignes.push(['Religions', `${esc(p.religions ?? '')}${p.officielle ? `<br><small>Officielle : ${esc(p.officielle)}</small>` : p.onu ? '<br><small>Pas de religion officielle</small>' : ''}`]);
    if (p.fete) lignes.push(['Fête nationale', `${dateFete(p.fete)}${p.histoire ? `<br><small>${esc(p.histoire)}</small>` : ''}`]);
    const groupes = Object.entries(alliances).filter(([, l]) => l.split(' ').includes(id)).map(([n]) => n);
    if (groupes.length) lignes.push(['Alliances', esc(groupes.join(', '))]);
    return `<dl>${lignes.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <details><summary>ⓘ Sources</summary><p class="source">Régime, religions et fête nationale : saisie indicative, à vérifier. Population et PIB : Banque mondiale. Dirigeants : Wikipédia. Partis et Parlement : Wikidata. La majorité parlementaire n'est pas indiquée.${dyn.maj ? ' Données du ' + new Date(dyn.maj).toLocaleDateString('fr-FR') + '.' : ''}</p></details>`;
  }
  function ouvrir(id, ll) {
    const p = pays[id], a = notif(id), fete = p.fete === jour();
    choisi = { id, ll: ll ?? point(id) };
    map.setFilter('choisi', ['==', ['get', 'id'], id]);
    reticule.hidden = true;
    void reticule.offsetWidth; // relance l'animation
    reticule.hidden = false;
    suivreReticule();
    const badges = [a && `<span class="badge ${a.couleur}">${esc(a.theme)} · ${a.medias} source${a.medias > 1 ? 's' : ''}</span>`,
      fete && '<span class="badge fete">★ Fête nationale</span>'].filter(Boolean).join(' ');
    const bandeau = fete ? `<p class="bandeau">🎉 <b>Fête nationale, ${dateFete(p.fete)}.</b> ${esc(p.histoire ?? '')}</p>` : '';
    afficher(`<img src="flags/${p.code}.svg" alt="Drapeau" onerror="this.remove()"><div><h2>${esc(p.nom)}</h2><p>${esc(p.capitale)}</p>${badges}</div>`,
      [['Actus', bandeau + vueActus(id)], ['Pays', vuePays(id)], [`Comprendre${analysesDe(id).length ? ' ' + analysesDe(id).length : ''}`, vueAnalyses(id)]], a || fete ? 0 : 1);
  }
  function aller(id) {
    const p = pays[id];
    $('#alliances').hidden = true;
    $('#calques').setAttribute('aria-expanded', false);
    ouvrir(id);
    const zoom = p.superficie < 3000 ? 6 : p.superficie < 100000 ? 4.5 : p.superficie < 2e6 ? 3 : 2;
    map.easeTo({ center: point(id), zoom, duration: mouvement ? 900 : 0, offset: [0, mobile() ? -innerHeight * .2 : 0] });
  }

  // Au doigt : on cherche autour du point touché ; si plusieurs pays, on demande.
  map.on('click', e => {
    const { x, y } = e.point, r = 14, layers = ['petits', 'terres'];
    const sous = map.queryRenderedFeatures(e.point, { layers });
    const autour = map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers });
    const ids = [...new Set([...sous, ...autour].map(f => f.properties.id))].filter(id => pays[id]);
    if (!ids.length) return fermer();
    const direct = sous.map(f => f.properties.id).find(id => pays[id]);
    if (ids.length === 1 || (map.getZoom() >= 5 && direct)) return ouvrir(direct ?? ids[0], [e.lngLat.lng, e.lngLat.lat]);
    fermer();
    afficher('<div><h2>Quel pays ?</h2></div>', [['', ids.slice(0, 8).map(id => `<button type="button" class="choix" data-id="${id}">${esc(pays[id].nom)}</button>`).join('')]], 0);
  });

  $('#fil').onclick = () => {
    fermer();
    const l = alertesTriees();
    const alertes = Object.entries(COULEURS).map(([c, [, nom]]) => {
      const g = l.filter(x => x[1].couleur === c);
      return g.length ? `<h3 class="${c}">${nom}</h3>` + g.map(([id, a]) => `<button type="button" class="choix" data-id="${id}"><i class="puce ${c}">${ICONES[a.theme] ?? '!'}</i>${esc(pays[id].nom)}<small>${esc(a.theme)} · ${a.medias} source${a.medias > 1 ? 's' : ''}</small></button>`).join('') : '';
    }).join('');
    const fetes = fetesDans(8).map(id => `<button type="button" class="choix" data-id="${id}"><i class="puce">★</i>${esc(pays[id].nom)}<small>${pays[id].fete === jour() ? "aujourd'hui" : dateFete(pays[id].fete)}</small></button>`).join('');
    const panne = (actus?.sources ?? []).filter(s => s.erreur).map(s => s.nom);
    afficher('<div><h2>Veille</h2></div>', [
      ['Alertes', `${alertes || '<p>Aucune alerte.</p>'}<p class="source">${actus ? 'Collecte du ' + quand(actus.maj) + '.' : 'Actualités indisponibles.'}${panne.length ? ' Sources en échec : ' + esc(panne.join(', ')) + '.' : ''}</p>`],
      ['Fêtes', fetes || '<p class="source">Aucune fête nationale dans les huit prochains jours.</p>'],
    ], 0);
  };

  let actif = null;
  for (const nom of Object.keys(alliances)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = nom;
    b.setAttribute('aria-pressed', false);
    b.onclick = () => {
      actif = actif === nom ? null : nom;
      $('#alliances').querySelectorAll('button:not(.filtre)').forEach(x => x.setAttribute('aria-pressed', x.textContent === actif));
      map.setFilter('membres', ['in', ['get', 'id'], ['literal', actif ? alliances[actif].split(' ') : []]]);
      $('#calques').textContent = actif ?? 'Calques';
      $('#alliances').hidden = true;
      $('#calques').setAttribute('aria-expanded', false);
    };
    $('#alliances').append(b);
  }
  // Filtres par couleur de notification.
  for (const [c, [, nom]] of Object.entries(COULEURS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `filtre ${c}`;
    b.textContent = '● ' + nom.split(' :')[0];
    b.setAttribute('aria-pressed', true);
    b.onclick = () => {
      masquees.has(c) ? masquees.delete(c) : masquees.add(c);
      b.setAttribute('aria-pressed', !masquees.has(c));
      dessinerAlertes();
    };
    $('#alliances').append(b);
  }
  $('#calques').onclick = e => {
    const nav = $('#alliances');
    nav.hidden = !nav.hidden;
    e.currentTarget.setAttribute('aria-expanded', !nav.hidden);
  };

  const champ = $('#recherche'), resultats = $('#resultats');
  const trouver = () => {
    const q = norm(champ.value.trim());
    return q ? Object.keys(pays).filter(id => norm(pays[id].nom).includes(q))
      .sort((a, b) => norm(pays[b].nom).startsWith(q) - norm(pays[a].nom).startsWith(q)).slice(0, 6) : [];
  };
  const prendre = id => { resultats.hidden = true; champ.value = ''; champ.blur(); aller(id); };
  champ.oninput = () => {
    const ids = trouver();
    resultats.hidden = !ids.length;
    resultats.innerHTML = ids.map(id => `<li><button type="button" data-id="${id}">${esc(pays[id].nom)}</button></li>`).join('');
    resultats.querySelectorAll('button').forEach(b => b.onclick = () => prendre(b.dataset.id));
  };
  champ.onkeydown = e => { const [id] = trouver(); if (e.key === 'Enter' && id) prendre(id); };

  // À la réouverture de l'application, on relit les actualités.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || Date.now() - charge.t < 6e5) return;
    charge.t = Date.now();
    const neuf = await chargerActus();
    if (neuf) { actus = neuf; dessinerAlertes(); }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
})().catch(e => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;bottom:20px;left:20px">Chargement impossible. Rechargez la page.</p>');
});
