const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, notation: 'compact', compactDisplay: 'long' });
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const dec = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const grand = v => v >= 1e10 ? `${entier.format(v / 1e9)} milliards` : v >= 1e9 ? `${dec.format(v / 1e9)} milliard${v >= 2e9 ? 's' : ''}` : `${entier.format(v / 1e6)} millions`;
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[-’'().]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
// Autres noms sous lesquels un pays est cherché.
const AUTRES_NOMS = { USA: 'usa amerique', GBR: 'angleterre grande bretagne uk', COD: 'rdc zaire congo kinshasa', COG: 'congo brazzaville',
  MMR: 'myanmar', NLD: 'hollande', ARE: 'emirats uae', PRK: 'coree du nord', KOR: 'coree du sud', CZE: 'republique tcheque', CIV: 'ivory coast',
  SWZ: 'swaziland', MKD: 'macedoine', BLR: 'belarus', CPV: 'cap vert', TUR: 'turkiye', VAT: 'saint siege', PSE: 'gaza cisjordanie' };
const mouvement = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = () => innerWidth < 700;
const ICONES = { 'Incident militaire': '⌖', 'Conflit armé': '✕', 'Catastrophe naturelle': '▲', 'Accident ou catastrophe industrielle': '✱', 'Crise sanitaire': '✚',
  'Attentat et violences': '!', 'Mouvement social': '≋', 'Crise politique': '↯', 'Crise diplomatique': '≠', 'Cyberattaque': '#',
  'Libertés et presse': '✎', 'Élections': '✓', 'Loi et institutions': '§', 'Accord et diplomatie': '⇄', 'Économie': '€', 'Science, climat et culture': '✦' };
const COULEURS = { rouge: ['#ff3b4e', 'Grave'], jaune: ['#ffd23f', 'À surveiller'], bleu: ['#4d94ff', 'À connaître'], vert: ['#4ade80', 'Science et culture'] };
// Pays très présents dans la presse suivie : les autres forment le « hors radar ».
const REGIONS = ['Afrique', 'Amériques', 'Asie', 'Europe', 'Océanie'];
const ORDRE = { rouge: 4, jaune: 3, bleu: 2, vert: 1 };
// Pays sans poste de chef de gouvernement distinct.
const SANS_POSTE = ['VEN', 'SYR', 'SMR', 'VAT'];
// Qui tient le gouvernement ? Le critère est institutionnel, pas la monarchie ou la république.
const SYSTEMES = {
  P: ['#4ade80', 'Régime parlementaire', 'Gouvernement responsable devant le Parlement'],
  S: ['#a5f3fc', 'Régime semi-présidentiel', 'Président élu et gouvernement responsable devant le Parlement'],
  R: ['#2563eb', 'Régime présidentiel', 'Exécutif non renversable par le Parlement'],
  C: ['#ffb02e', 'Pouvoir concentré'],
  T: ['#9f1239', 'Armée ou transition'],
  X: ['#8b95a1', 'Cas particulier', 'Exécutif élu par le Parlement, sans pouvoir être renversé'],
};
// Là où aucun parti n'existe légalement, ou aucun parti tout court, la fiche le dit.
const SANS_PARTIS = { ARE: 'partis interdits dans le pays', KWT: 'pas de partis légaux dans le pays', BHR: 'pas de partis légaux dans le pays', FSM: 'le pays n’a pas de partis' };
// Sous « Pouvoir concentré » et « Armée ou transition », chaque fiche dit son cas (classement de Wikipédia).
const POUVOIRS = Object.fromEntries([
  ['Monarque qui gouverne', 'ARE BHR BTN JOR KWT LIE MAR MCO QAT TON'], ['Monarchie absolue', 'BRN OMN SAU SWZ'],
  ['Monarchie élective religieuse', 'VAT'], ['Parti unique', 'CHN CUB ERI LAO PRK VNM'], ['Autorité religieuse au sommet', 'AFG IRN'],
  ['Junte militaire', 'BFA GNB MDG MLI NER SDN'], ['Gouvernement provisoire', 'LBY SOM SSD SYR YEM'],
].flatMap(([cas, ids]) => ids.split(' ').map(id => [id, cas])));
const quand = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ilya = t => { const h = Math.round((Date.now() - t) / 36e5); return h < 1 ? 'à l’instant' : h < 48 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`; };
const jour = (d = new Date()) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateFete = f => new Date(2024, +f.slice(0, 2) - 1, +f.slice(3)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const titreCourt = f => {
  const t = f.replace(/^liste des Premiers ministres.*/i, 'Premier ministre').replace(/premier ou première ministre/i, 'Premier ministre').replace(' ou reine', '');
  return t.match(/^(président du (gouvernement|conseil des ministres|conseil)|chef du gouvernement|chef de l['’](État|exécutif)|ministre d[’']État|président, chef du gouvernement|prince héritier et Premier ministre)/i)?.[0]
    ?? t.replace(/ (de la |de l'|de l’|des |du |de |d'|d’).*$/, '');
};
const reglage = (cle, defaut) => { try { return JSON.parse(localStorage.getItem('atlas.' + cle)) ?? defaut; } catch { return defaut; } };
const regler = (cle, v) => { try { localStorage.setItem('atlas.' + cle, JSON.stringify(v)); } catch { /* stockage indisponible */ } };

(async () => {
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const chargerActus = () => fetch('data/actus.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  let actus;
  const [geo, pays, alliances, dyn, dossiers, acteurs, contextes, zones, nucleaire, partis, empire, empireZones] = await Promise.all([
    json('data/frontieres.geojson'), json('data/pays.json'), json('data/alliances.json'),
    json('data/dynamique.json').catch(() => ({ pays: {} })),
    json('data/dossiers.json').catch(() => []),
    json('data/acteurs.json').catch(() => []),
    json('data/contextes.json').catch(() => []),
    json('data/zones.geojson').catch(() => ({ type: 'FeatureCollection', features: [] })),
    json('data/nucleaire.json').catch(() => null),
    json('data/partis.json').catch(() => ({})),
    json('data/empire.json').catch(() => null),
    json('data/empire-zones.geojson').catch(() => null),
  ]);
  actus = await chargerActus();
  const NOMS_FR = { 'Leo XIV': 'Léon XIV' };
  for (const f of Object.values(dyn.pays)) for (const x of [f.etat, f.gouvernement]) if (NOMS_FR[x?.nom]) x.nom = NOMS_FR[x.nom];
  let chargeA = Date.now();
  const ouverteA = Date.now();

  // Les alliances de chaque pays, établies une fois pour toutes.
  const alliancesDe = {};
  for (const [n, l] of Object.entries(alliances)) for (const id of l.split(' ')) (alliancesDe[id] ??= []).push(n);
  const parHab = d => d.pib && d.population ? d.pib.v / d.population.v : 0;
  // Les montants sont publiés en dollars : convertis au cours moyen de leur année, sinon laissés en dollars.
  const cours = an => dyn.taux?.[an] ?? dyn.taux?.[Object.keys(dyn.taux ?? {}).sort().at(-1)];
  const monnaie = an => cours(an) ? '€' : '$';
  const converti = (v, an) => v / (cours(an) ?? 1);
  // Rangs mondiaux calculés parmi les États membres de l'ONU.
  const rangs = valeur => new Map(Object.keys(pays).filter(id => pays[id].onu).map(id => [id, valeur(dyn.pays[id] ?? {})]).filter(x => x[1])
    .sort((a, b) => b[1] - a[1]).map(([id], i) => [id, i + 1]));
  const rangPib = rangs(d => d.pib?.v), rangHab = rangs(parHab), rangPop = rangs(d => d.population?.v), rangVie = rangs(d => d.esperance?.v);

  const reperes = new Map(geo.features.filter(f => pays[f.properties.id]).map(f => [f.properties.id, [f.properties.x, f.properties.y]]));
  const point = id => reperes.get(id) ?? [pays[id].lng, pays[id].lat];
  const collection = features => ({ type: 'FeatureCollection', features });
  const ligne = (coordinates, p = {}) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates } });
  const pas = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const grille = collection([...pas(-180, 160, 17).map(x => ligne(pas(-80, 80, 32).map(y => [x, y]))),
    ...pas(-60, 60, 6).map(y => ligne(pas(-180, 180, 72).map(x => [x, y])))]);
  const petits = collection(Object.entries(pays).filter(([, p]) => p.superficie < 3000)
    .map(([id, p]) => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })));
  const RIEN = ['==', ['get', 'id'], '-'];
  const dans = ids => ['in', ['get', 'id'], ['literal', ids]];

  const map = new maplibregl.Map({
    container: 'globe', center: [8, 28], zoom: mobile() ? 1.3 : 2, maxZoom: 9,
    attributionControl: false, dragRotate: false,
    style: {
      version: 8, projection: { type: 'globe' },
      sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, .9, 5, 0] },
      sources: { pays: { type: 'geojson', data: geo }, petits: { type: 'geojson', data: petits }, grille: { type: 'geojson', data: grille },
        liens: { type: 'geojson', data: collection([]) } },
      layers: [
        { id: 'mer', type: 'background', paint: { 'background-color': '#0c2a4a' } },
        { id: 'grille', type: 'line', source: 'grille', paint: { 'line-color': '#4fe3f2', 'line-opacity': .13, 'line-width': .6 } },
        { id: 'terres', type: 'fill', source: 'pays', paint: { 'fill-color': '#22597a' } },
        { id: 'teinte', type: 'fill', source: 'pays', filter: RIEN, paint: { 'fill-color': '#17455f' } },
        { id: 'choisi', type: 'fill', source: 'pays', filter: RIEN, paint: { 'fill-color': '#4fe3f2', 'fill-opacity': .4 } },
        { id: 'frontieres', type: 'line', source: 'pays', paint: { 'line-color': '#4fe3f2', 'line-opacity': .7, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 6, 1.4] } },
        { id: 'voisins', type: 'line', source: 'pays', filter: RIEN, paint: { 'line-color': '#fff', 'line-width': 1.5, 'line-dasharray': [2, 1.5] } },
        { id: 'liens', type: 'line', source: 'liens', paint: { 'line-color': ['get', 'couleur'], 'line-width': 1.5, 'line-dasharray': [2, 2] } },
        { id: 'petits', type: 'circle', source: 'petits', minzoom: 2.5, paint: { 'circle-radius': 5, 'circle-color': '#22597a', 'circle-stroke-color': '#4fe3f2', 'circle-stroke-width': 1.5 } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation();
  // La capitale n'apparaît que pour le pays ouvert : son point et son nom.
  const repereCapitale = document.createElement('div');
  repereCapitale.className = 'capmark';
  const marqueCapitale = new maplibregl.Marker({ element: repereCapitale, anchor: 'left', offset: [-4, 0], opacityWhenCovered: '0' });
  function montrerCapitale(p) {
    marqueCapitale.remove();
    if (!p?.cap) return;
    repereCapitale.innerHTML = `<i></i><span>${esc(p.capitale.split(/[,;/(]/)[0].trim())}</span>`;
    marqueCapitale.setLngLat(p.cap).addTo(map);
  }

  /* ---------- Réglages ---------- */
  const masquees = new Set(reglage('masquees', []));

  // Ce qui était déjà là à la visite précédente, retenu sur ce téléphone seulement.
  const AUTRE_VISITE = 15 * 60e3;
  let memoire = reglage('vus', null);
  function noter(retour) {
    if (!actus) return;
    const ici = Object.fromEntries((actus.evenements ?? []).flatMap(e => e.liens.map(l => [l, { m: e.morts, n: e.medias }])));
    const t = Date.now();
    // À la toute première visite, rien n'est « nouveau ».
    if (!memoire) memoire = { base: ici, vu: ici, t, annonce: Object.fromEntries((actus.evenements ?? []).filter(e => e.majeur).flatMap(e => e.liens.map(l => [l, ici[l]]))) };
    else {
      if (retour && t - memoire.t > AUTRE_VISITE) Object.assign(memoire, { base: memoire.vu, vu: {} });
      Object.assign(memoire.vu, ici);
      memoire.t = t;
    }
    // Titres déjà lus, notés « pays lien » ; ceux qui ont quitté la collecte sont oubliés.
    const presents = (actus.articles ?? []).flatMap(x => x.pays.map(p => `${p} ${x.lien}`));
    const lus = memoire.titres && new Set(memoire.titres);
    // À la toute première visite, tout est tenu pour lu : le compteur part de zéro.
    memoire.titres = lus ? presents.filter(x => lus.has(x)) : presents;
    regler('vus', memoire);
  }
  // Nouveau, ou déjà vu mais aggravé : bilan en forte hausse, ou bien plus de médias.
  function nouveaute(e) {
    const deja = e.liens.map(l => memoire?.base[l]).filter(Boolean);
    if (!deja.length) return memoire ? 'Nouveau' : '';
    return aggrave(e, deja) ? 'Du nouveau' : '';
  }
  function aggrave(e, deja) {
    const m = Math.max(...deja.map(x => x.m)), n = Math.max(...deja.map(x => x.n));
    return e.morts >= Math.max(m * 1.5, m + 10) || e.medias >= n + 2;
  }
  // La fenêtre annonce un fait majeur une fois, quand il le devient, puis seulement s'il s'aggrave.
  function aAnnoncer(e) {
    const deja = e.liens.map(l => memoire.annonce?.[l]).filter(Boolean);
    return !deja.length || aggrave(e, deja);
  }
  const titresDe = id => (actus?.articles ?? []).filter(a => a.pays.includes(id)).map(a => `${id} ${a.lien}`);
  // Combien de titres sur ce pays depuis qu'on l'a ouvert.
  function nonLus(id) {
    const lus = new Set(memoire?.titres);
    return memoire ? new Set(titresDe(id).filter(x => !lus.has(x))).size : 0;
  }
  function lirePays(id) {
    if (!memoire || !nonLus(id)) return;
    memoire.titres = [...new Set([...memoire.titres, ...titresDe(id)])];
    regler('vus', memoire);
    dessiner();
  }
  // Les faits majeurs en cours, réduits à leur titre.
  const faitsMajeurs = () => (actus?.evenements ?? []).filter(e => e.majeur && !masquees.has(e.couleur) && e.pays.some(id => pays[id]));
  // Chaque titre porte à côté de lui le ou les pays à ouvrir.
  const titresSeuls = l => l.map((e, i) => `<div class="fait ${e.couleur}" data-fait="${e.pays.find(id => pays[id])}"><p>${esc(e.titre)}</p><div>${e.pays.filter(id => pays[id]).slice(0, 2)
    .map(id => `<button type="button" data-important="${id}">${esc(pays[id].nom)}</button>`).join('')}</div></div>`).join('');
  function brancherTitres(zone, avant) {
    // Toute la carte mène au pays, sur ses actualités ; un bouton de pays précise lequel.
    const voir = id => { avant?.(); aller(id); onglets.querySelector('button')?.click(); };
    zone.querySelectorAll('[data-fait]').forEach(c => c.onclick = e => voir(e.target.closest('[data-important]')?.dataset.important ?? c.dataset.fait));
  }
  // Au lancement : ce qui est apparu ou s'est aggravé depuis la dernière fois, et pas encore vu.
  function annoncer() {
    const fenetre = $('#important');
    if (fenetre.open || !$('#fiche').hidden) return;
    const l = faitsMajeurs().filter(aAnnoncer).slice(0, 4);
    if (!l.length) return;
    fenetre.innerHTML = `<h2 tabindex="-1" autofocus>Important depuis la dernière fois</h2>${titresSeuls(l)}<button type="button" class="clore">Fermer</button>`;
    const fermerAnnonce = () => fenetre.close();
    fenetre.onclose = () => {
      const notes = l.flatMap(e => e.liens.map(x => [x, { m: e.morts, n: e.medias }]));
      memoire.annonce = Object.fromEntries([...Object.entries(memoire.annonce ?? {}), ...notes].slice(-300));
      regler('vus', memoire);
    };
    fenetre.onclick = e => { if (e.target === fenetre) fermerAnnonce(); };
    fenetre.querySelector('.clore').onclick = fermerAnnonce;
    brancherTitres(fenetre, fermerAnnonce);
    fenetre.showModal();
  }
  // La visite est enregistrée dès l'ouverture : sans cela, ni nouveautés, ni compteurs, ni fenêtre.
  noter(true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && memoire) { memoire.t = Date.now(); regler('vus', memoire); } });
  // Jusqu'à trois calques superposés, dont un seul de données ; « calque » désigne le principal.
  let actifs = reglage('calques', [reglage('calque', null)].filter(Boolean)).slice(0, 3);
  let calque = actifs.find(k => !k.startsWith('a:')) ?? actifs[0] ?? null, muette = reglage('muette', false);

  /* ---------- Actualités ---------- */
  const notif = id => {
    const a = actus?.alertes?.[id];
    return a && [a, ...a.autres ?? []].find(x => !masquees.has(x.couleur));
  };
  const alertesTriees = () => Object.keys(actus?.alertes ?? {}).filter(id => pays[id] && notif(id)).map(id => [id, notif(id)])
    .sort((a, b) => ORDRE[b[1].couleur] - ORDRE[a[1].couleur] || b[1].niveau - a[1].niveau || b[1].medias - a[1].medias);
  const fetesDans = n => {
    const jours = Array.from({ length: n }, (_, i) => jour(new Date(Date.now() + i * 864e5)));
    return Object.keys(pays).filter(id => pays[id].onu && jours.includes(pays[id].fete)).sort((a, b) => jours.indexOf(pays[a].fete) - jours.indexOf(pays[b].fete));
  };

  /* ---------- Repères et étiquettes ---------- */
  const etiquettes = geo.features.filter(f => pays[f.properties.id]).sort((a, b) => a.properties.z - b.properties.z).map(f => {
    const el = document.createElement('div');
    el.className = 'etiquette';
    el.textContent = pays[f.properties.id].nom;
    return { p: f.properties, el, m: new maplibregl.Marker({ element: el, opacityWhenCovered: '0' }).setLngLat([f.properties.x, f.properties.y]) };
  });
  // Le pays ouvert porte son nom au-dessus du viseur : ses autres étiquettes s'effacent.
  let marques = [], cible = null;
  const devant = ll => map.getCenter().distanceTo(new maplibregl.LngLat(...ll)) < 8e6;
  const chevauche = (b, l) => l.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  function placer() {
    const z = map.getZoom(), pris = [], nommes = [];
    for (const r of marques) {
      const vu = devant(r.ll) && (r.classe !== 'discret' || z >= 3.5);
      if (vu) r.m.addTo(map); else r.m.remove();
      if (!vu) continue;
      const pt = map.project(r.ll);
      pris.push([pt.x - 12, pt.y - 12, pt.x + 12, pt.y + 12]);
      const b = r.el.querySelector('b');
      if (!b) continue;
      const l = b.textContent.length * 4, boite = [pt.x - l, pt.y + 12, pt.x + l, pt.y + 26];
      b.hidden = muette || r.id === cible || chevauche(boite, nommes);
      if (!b.hidden) { nommes.push(boite); pris.push(boite); }
    }
    const marquesIds = new Set(marques.filter(r => r.niveau !== 1 && r.niveau !== 0).map(r => r.id));
    for (const e of etiquettes) {
      const pt = map.project([e.p.x, e.p.y]), l = e.el.textContent.length * 4;
      const boite = [pt.x - l, pt.y - 8, pt.x + l, pt.y + 8];
      const vu = !muette && e.p.id !== cible && e.p.z <= z + 1.3 && !marquesIds.has(e.p.id) && devant([e.p.x, e.p.y])
        && pt.x > 0 && pt.y > 0 && pt.x < innerWidth && pt.y < innerHeight && !chevauche(boite, pris);
      if (vu) { pris.push(boite); e.m.addTo(map); } else e.m.remove();
    }
  }
  map.on('moveend', placer);
  function marquer(id, niveau, icone, classe, libelle, decalage = [0, 0]) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `repere ${classe}`;
    el.setAttribute('aria-label', `${pays[id].nom} : ${libelle}`);
    // Le compteur monte avec les titres non lus ; la notification reste une fois le pays ouvert.
    let n = classe === 'discret' || classe === 'fete' ? 0 : nonLus(id);
    // Sur un petit point, un seul titre n'apprend rien : le chiffre apparaît à partir de deux.
    if (niveau === 1 && n < 2) n = 0;
    if (n) el.setAttribute('aria-label', `${pays[id].nom} : ${libelle}, ${n} titre${n > 1 ? 's' : ''} non lu${n > 1 ? 's' : ''}`);
    el.innerHTML = `<i>${icone}</i>${n ? `<em>${n > 99 ? '99+' : n}</em>` : ''}${niveau < 2 ? '' : `<b>${esc(pays[id].nom)}</b>`}`;
    el.onclick = e => { e.stopPropagation(); aller(id); };
    return { id, niveau, classe, el, ll: point(id), m: new maplibregl.Marker({ element: el, offset: decalage, opacityWhenCovered: '0' }).setLngLat(point(id)) };
  }
  function confettis(id) {
    const r = marquer(id, 0, '★', 'fete', 'fête nationale', notif(id) ? [0, -34] : [0, 0]);
    r.el.insertAdjacentHTML('beforeend', Array.from({ length: 12 }, (_, i) =>
      `<u style="--a:${i * 30}deg;--t:${['#ff3b4e', '#ffd23f', '#4d94ff', '#4ade80', '#ff8ad8'][i % 5]};--d:${(i % 4) * .2}s"></u>`).join(''));
    return r;
  }
  function dessiner() {
    marques.forEach(r => r.m.remove());
    const l = alertesTriees();
    // Une notification pour chaque fait concret, sans plafond ; les autres titres n'apparaissent qu'en zoomant.
    const signales = new Set(l.map(x => x[0]));
    const discrets = [...new Set((actus?.articles ?? []).flatMap(a => a.pays))].filter(id => pays[id] && !signales.has(id) && !notif(id));
    marques = [...discrets.map(id => marquer(id, 0, '', 'discret', 'actualité')),
      ...l.map(([id, a]) => marquer(id, a.niveau, ICONES[a.theme] ?? '!', `n${a.niveau} ${a.couleur}`, a.theme)),
      ...fetesDans(1).map(confettis)];
    const forts = l.filter(([, a]) => a.niveau > 1);
    map.setFilter('teinte', calque ? RIEN : dans(forts.map(x => x[0])));
    // Teinte opaque, mélangée d'avance : en transparence, le globe la superposait par endroits et coupait les grands pays.
    const voile = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .3 + parseInt('#17455f'.slice(i, i + 2), 16) * .7).toString(16).padStart(2, '0')).join('');
    if (forts.length) map.setPaintProperty('teinte', 'fill-color', ['match', ['get', 'id'], ...forts.flatMap(([id, a]) => [id, voile(COULEURS[a.couleur][0])]), '#17455f']);
    const liens = [];
    for (const e of actus?.evenements ?? []) {
      const [a, b] = e.pays.filter(id => pays[id]);
      if (!b || e.medias < 2 || masquees.has(e.couleur) ) continue;
      const [p, q] = [point(a), point(b)];
      liens.push(ligne(pas(0, 1, 30).map(k => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]), { couleur: COULEURS[e.couleur][0] }));
    }
    map.getSource('liens').setData(collection(liens));
    // Le chiffre sur « Actus » ne compte que les faits graves apparus ou aggravés depuis la dernière visite.
    $('#compte').textContent = (actus?.evenements ?? []).filter(e => e.couleur === 'rouge' && !masquees.has(e.couleur) && nouveaute(e)).length || '';
    annoncer();
    const etat = $('#etat'), age = actus ? Date.now() - actus.maj : null;
    etat.textContent = (navigator.onLine ? '' : 'hors ligne · ') + (actus ? `collecte ${ilya(actus.maj)}` : 'actualités indisponibles');
    etat.classList.toggle('vieux', !navigator.onLine || !actus || age > 6 * 36e5);
    placer();
  }

  /* ---------- Calques de données ---------- */
  let cumul, cumulDe;
  const tension = id => {
    if (cumulDe !== actus) {
      cumul = {}; cumulDe = actus;
      for (const h of Object.values(actus?.historique ?? {})) for (const [k, e] of Object.entries(h))
        cumul[k] = (cumul[k] ?? 0) + (e.couleur === 'rouge' ? 2 : e.couleur === 'jaune' ? 1 : 0);
    }
    return cumul[id] ?? 0;
  };
  // Cinq teintes bien séparées : du violet (bas) au jaune (haut) ; et, pour ce qui pèse, du crème au lie-de-vin.
  const QUANTITE = ['#8b3fbf', '#2f6fe4', '#12b5a5', '#8fd14f', '#ffe14d'];
  const degrade = (titre, valeur, format, couleurs = QUANTITE) => ({ titre, dire: id => valeur(id) != null ? format(valeur(id)) : 'pas de donnée', peindre() {
    const v = Object.keys(pays).map(id => [id, valeur(id)]).filter(x => x[1] != null && x[1] !== 0);
    if (!v.length) return { couleurs: [], html: 'Pas encore de données : ce calque se remplit au fil des jours.' };
    const tries = v.map(x => x[1]).sort((a, b) => a - b);
    // Couleur selon le rang : un pays hors norme n'écrase pas les autres.
    const teinte = x => couleurs[Math.min(couleurs.length - 1, Math.floor(tries.indexOf(x) / tries.length * couleurs.length))];
    return { couleurs: v.map(([id, x]) => [id, teinte(x)]), html: `<div class="degrade" style="background:linear-gradient(90deg,${couleurs.map((x, i) => `${x} ${i * 100 / couleurs.length}% ${(i + 1) * 100 / couleurs.length}%`)})"></div>
      <div class="bornes"><span>${format(tries[0])}</span><span>médiane ${format(tries[tries.length >> 1])}</span><span>${format(tries.at(-1))}</span></div><small>gris : pas de donnée</small>` };
  } });
  // Des paliers fixes, là où des tranches de même effectif écraseraient les écarts.
  const paliers = (titre, valeur, format, classes, unite) => ({ titre, dire: id => valeur(id) != null ? format(valeur(id)) : 'pas de donnée', peindre() {
    const v = Object.keys(pays).map(id => [id, valeur(id)]).filter(x => x[1] != null);
    if (!v.length) return { couleurs: [], html: 'Pas encore de données : ce calque se remplit au fil des jours.' };
    return { couleurs: v.map(([id, x]) => [id, classes.find(([seuil]) => x < seuil)[2]]),
      html: `<div class="paliers">${classes.map(([, nom, c]) => `<span><i style="background:${c}"></i>${esc(nom)}</span>`).join('')}</div><small>${esc(unite)} · gris : pas de donnée</small>` };
  } });
  const HABITANTS = [[1e6, '< 1', '#8f6ad0'], [1e7, '1–10', '#4677d9'], [3e7, '10–30', '#3fa7a0'], [8e7, '30–80', '#8ccb5e'], [2e8, '80–200', '#ffd84d'], [1e9, '200+', '#ff8c2a'], [Infinity, '1 Md+', '#e5213f']];
  // Le rouge dit une faiblesse, le vert une bonne situation ; pour la population, il marque la saturation.
  const GRAVITE = ['#2f9e6e', '#8ccb5e', '#fff1b8', '#ffc145', '#ff7a29', '#e5383b', '#8f1456'];
  const classer = (teintes, ...bornes) => bornes.map(([seuil, nom], i) => [seuil, nom, teintes[i]]);
  const RICHESSE = classer([...GRAVITE].reverse(), [2000, '< 2'], [5000, '2–5'], [10000, '5–10'], [20000, '10–20'], [35000, '20–35'], [60000, '35–60'], [Infinity, '60+']);
  const DETTE = classer(GRAVITE, [30, '< 30'], [60, '30–60'], [90, '60–90'], [120, '90–120'], [180, '120–180'], [Infinity, '180+']);
  const CHOMAGE = classer(GRAVITE, [3, '< 3'], [5, '3–5'], [7, '5–7'], [10, '7–10'], [15, '10–15'], [25, '15–25'], [Infinity, '25+']);
  const VIE = classer([...GRAVITE].reverse(), [60, '< 60'], [65, '60–65'], [70, '65–70'], [75, '70–75'], [79, '75–79'], [82, '79–82'], [Infinity, '82+']);
  const categories = (titre, liste) => ({ titre, dire: id => liste.find(([, , ids]) => ids.includes(id))?.[0] ?? (liste.length > 1 ? 'pas de donnée' : 'non membre'),
    peindre: () => ({ couleurs: liste.flatMap(([, c, ids]) => ids.map(id => [id, c])),
      html: liste.filter(x => x[2].length).map(([n, c, ids]) => `<span class="cle"><i style="background:${c}"></i>${esc(n)} <small>${ids.length}</small></span>`).join('') }) });
  // Le calque politique distingue chaque cas, au lieu de les réunir sous une même couleur.
  const CAS = [['Monarque qui gouverne', '#ffb02e'], ['Monarchie absolue', '#92561a'], ['Parti unique', '#d946ef'], ['Autorité religieuse au sommet', '#8b5cf6'],
    ['Junte militaire', '#ef4444'], ['Gouvernement provisoire', '#f9a8d4']];
  const casDe = id => POUVOIRS[id] === 'Monarchie élective religieuse' ? 'Monarchie absolue' : POUVOIRS[id];
  const ids = garde => Object.keys(pays).filter(id => pays[id].onu || id === 'VAT').filter(garde);
  const modeles = Object.entries(SYSTEMES).flatMap(([k, [c, nom]]) => {
    const reste = ids(id => pays[id].systeme === k && !casDe(id));
    // Dans la légende, chaque couleur dit ce qu'elle désigne.
    nom = { T: 'Régime dominé par l’armée', X: 'Exécutif élu, non renversable' }[k] ?? nom;
    return k === 'C' || k === 'T' ? [[nom, c, reste]] : [[nom, c, ids(id => pays[id].systeme === k)]];
  }).concat(CAS.map(([nom, c]) => [nom, c, ids(id => casDe(id) === nom)]));
  // Puissances nucléaires : le nombre d'ogives de chacune, estimé par le SIPRI.
  const ogives = Object.entries(nucleaire?.pays ?? {}).sort((a, b) => b[1].total - a[1].total);
  const arme = n => n >= 1000 ? '#e5383b' : n >= 300 ? '#ff7a29' : n >= 100 ? '#ffc145' : '#fff1b8';
  const janvier = nucleaire ? `janvier ${nucleaire.date.slice(0, 4)}` : '';
  const atome = { titre: 'Puissances nucléaires', dire: id => nucleaire.pays[id] ? `${entier.format(nucleaire.pays[id].total)} ogives (estimation)` : 'pas d’arme nucléaire connue',
    peindre: () => ({ couleurs: ogives.map(([id, x]) => [id, arme(x.total)]),
      html: `<div class="ogives">${ogives.map(([id, x]) => `<span><i style="background:${arme(x.total)}"></i>${esc(pays[id].nom)}</span><b>${entier.format(x.total)}</b>`).join('')}</div>
        <small>Total des ogives, retirées comprises · SIPRI, ${janvier}</small>` }) };
  // Les territoires passés sous domination française, et depuis quand ou jusqu'à quand.
  const statuts = Object.values(empire?.statuts ?? {});
  const passe = id => { const s = statuts.find(x => id in x.pays); return s?.pays[id] ?? null; };
  const france = { ...categories('Domination française', statuts.map(s => [s.nom, s.couleur, Object.keys(s.pays).filter(id => pays[id])])),
    dire: id => passe(id) ?? 'jamais sous domination française durable' };
  // Là où la France n'a tenu qu'une partie d'un pays, seules la région ou les villes prennent la couleur.
  const partiels = new Set((empireZones?.features ?? []).map(f => f.properties.id));
  const peindrePays = france.peindre;
  france.peindre = () => { const r = peindrePays();
    return { ...r, couleurs: r.couleurs.filter(([id]) => !partiels.has(id)), zones: r.couleurs.filter(([id]) => partiels.has(id)) }; };
  france.note = 'Les zones partielles suivent les régions actuelles : leurs limites sont approximatives.';
  // Les calques sont rangés par question posée à la carte.
  const ANGLES = {
    'Politique': { systeme: categories('Modèle politique', modeles), tension: { ...degrade('Tension sur 30 jours', tension, x => x >= 20 ? 'très forte' : x >= 6 ? 'forte' : 'ponctuelle', ['#5c4a1e', '#a8701f', '#e0562f', '#ff3b4e']), note: 'Points cumulés des jours signalés dans la presse suivie : 2 par jour grave, 1 par jour à surveiller.' } },
    ...(ogives.length && { 'Défense': { nucleaire: atome } }),
    ...(statuts.length && { 'Histoire': { empire: france } }),
    'Économie': {
      pibhab: paliers('PIB par habitant', id => { const v = parHab(dyn.pays[id] ?? {}); return v ? converti(v) : null; }, x => `${entier.format(x)} ${monnaie()}`, RICHESSE, `milliers de ${monnaie() === '€' ? 'euros' : 'dollars'}`),
      dette: paliers('Dette publique, en % du PIB', id => dyn.pays[id]?.dette?.v, x => `${dec.format(x)} %`, DETTE, '% du PIB'),
      chomage: paliers('Chômage', id => dyn.pays[id]?.chomage?.v, x => `${dec.format(x)} %`, CHOMAGE, '% des actifs'),
    },
    'Population': {
      population: paliers('Population', id => dyn.pays[id]?.population?.v, x => nf.format(x), HABITANTS, 'millions d’habitants'),
      vie: paliers('Espérance de vie', id => dyn.pays[id]?.esperance?.v, x => `${dec.format(x)} ans`, VIE, 'ans'),
    },
  };
  // Nom complet et rôle en une ligne : la légende d'une alliance.
  const PRESENTATION = {
    'UE': ['Union européenne', 'Union politique et économique, avec un marché unique.'],
    'OTAN': ['Organisation du traité de l’Atlantique nord', 'Alliance militaire : une attaque contre un membre vaut contre tous.'],
    'G7': ['Groupe des sept', 'Concertation de grandes économies démocratiques.'],
    'G20': ['Groupe des vingt', 'Forum économique des principales puissances, avec aussi l’UE et l’Union africaine.'],
    'BRICS+': ['Brésil, Russie, Inde, Chine, Afrique du Sud et nouveaux membres', 'Forum de grands pays émergents.'],
    'Union africaine': ['Union africaine', 'Organisation du continent : paix et intégration.'],
    'ASEAN': ['Association des nations de l’Asie du Sud-Est', 'Coopération économique et politique régionale.'],
    'OCS': ['Organisation de coopération de Shanghai', 'Sécurité et économie, autour de la Chine et de la Russie.'],
    'Mercosur': ['Marché commun du Sud', 'Marché commun sud-américain.'],
  };
  const alliance = (n, ids) => {
    const [nom, role] = PRESENTATION[n] ?? [n, ''];
    return { titre: nom, dire: id => ids.includes(id) ? 'membre' : 'non membre',
      peindre: () => ({ couleurs: ids.map(id => [id, '#e0c060']), html: `<span class="cle"><i style="background:#e0c060"></i>${ids.length} États membres</span><br><small>${esc(role)}</small>` }) };
  };
  const groupes = Object.fromEntries(Object.entries(alliances).map(([n, l]) => ['a:' + n, alliance(n, l.split(' '))]));
  const CALQUES = Object.assign({}, ...Object.values(ANGLES), groupes);
  // Fenêtre fermée : sur téléphone, le globe se place sous la légende au lieu de passer derrière.
  function marge() {
    const l = $('#legende');
    return { top: mobile() && !l.hidden ? l.offsetTop + l.offsetHeight : 0, bottom: 0, left: 0, right: 0 };
  }
  function decadrer() {
    if (!$('#fiche').hidden) return;
    const m = marge(), a = map.getPadding();
    if (a.top !== m.top || a.bottom) map.easeTo({ padding: m, duration: mouvement ? 400 : 0 });
  }
  const MAX_CALQUES = 3, estAlliance = k => k.startsWith('a:');
  const membres = k => alliances[k.slice(2)].split(' ').filter(id => pays[id]);
  const nomCalque = k => estAlliance(k) ? k.slice(2) : CALQUES[k].titre;
  const plein = k => !actifs.includes(k) && (estAlliance(k) ? actifs : actifs.filter(estAlliance)).length >= MAX_CALQUES;
  // Décoche un calque coché, coche les autres ; un calque de données remplace le précédent.
  function basculer(k) {
    if (!k) actifs = [];
    else if (actifs.includes(k)) actifs = actifs.filter(x => x !== k);
    else if (!plein(k)) {
      actifs = [...(estAlliance(k) ? actifs : actifs.filter(estAlliance)), k];
      // Un filtre qu'on ajoute montre sa légende, même si la précédente avait été repliée.
      regler('legende', true);
    }
    regler('calques', actifs);
    peindre();
    dessiner();
  }
  // Une alliance seule, plusieurs croisées, ou un calque de données limité à leurs membres communs.
  function composer() {
    actifs = actifs.filter(k => CALQUES[k]);
    const donnees = actifs.find(k => !estAlliance(k)), unions = actifs.filter(estAlliance), noms = unions.map(nomCalque);
    calque = donnees ?? unions[0] ?? null;
    if (!calque || (donnees ? !unions.length : unions.length === 1)) return CALQUES[calque];
    const listes = unions.map(membres), tous = [...new Set(listes.flat())], siens = id => noms.filter((_, i) => listes[i].includes(id));
    const communs = tous.filter(id => siens(id).length === unions.length);
    if (donnees) {
      const c = CALQUES[donnees], ensemble = noms.join(' + ');
      return { titre: `${c.titre} · ${ensemble}`, dire: id => communs.includes(id) ? c.dire(id) : `hors ${ensemble}`,
        peindre: () => { const r = c.peindre(); return { couleurs: r.couleurs.filter(([id]) => communs.includes(id)), zones: r.zones?.filter(([id]) => communs.includes(id)),
          html: `${r.html}<small> · membres ${unions.length > 1 ? 'communs à' : 'de'} ${esc(noms.join(' et '))} seulement</small>` }; } };
    }
    const cas = noms.length === 2
      ? [['Les deux', '#5eead4', communs], ...noms.map((n, i) => [`${n} seule`, ['#e0c060', '#a78bfa'][i], tous.filter(id => siens(id).join() === n)])]
      : [['Les trois', '#5eead4'], ['Deux sur trois', '#e0c060'], ['Une seule', '#a78bfa']].map(([n, c], i) => [n, c, tous.filter(id => siens(id).length === 3 - i)]);
    return { ...categories(noms.join(' + '), cas), dire: id => siens(id).join(' + ') || 'non membre' };
  }
  function peindre() {
    const c = composer(), legende = $('#legende');
    if (map.getLayer('zones-neutre')) map.setLayoutProperty('zones-neutre', 'visibility', calque ? 'visible' : 'none');
    const rendu = c?.peindre();
    const reste = calque && estAlliance(calque) ? '#132c40' : '#39424f';
    // Aucun pays commun : tout est neutre, pour ne pas laisser croire que le calque est absent.
    map.setPaintProperty('terres', 'fill-color', rendu?.couleurs.length ? ['match', ['get', 'id'], ...rendu.couleurs.flat(), reste] : actifs.length > 1 ? reste : '#17455f');
    const zonees = rendu?.zones ?? [];
    for (const [couche, propriete] of [['empire-zones', 'fill-color'], ['empire-points', 'circle-color']]) {
      if (!map.getLayer(couche)) continue;
      map.setLayoutProperty(couche, 'visibility', zonees.length ? 'visible' : 'none');
      if (zonees.length) {
        map.setFilter(couche, ['all', ['==', ['geometry-type'], couche === 'empire-points' ? 'Point' : 'Polygon'], ['in', ['get', 'id'], ['literal', zonees.map(([id]) => id)]]]);
        map.setPaintProperty(couche, propriete, ['match', ['get', 'id'], ...zonees.flat(), 'transparent']);
      }
    }
    legende.hidden = !rendu;
    const ici = choisi && c?.dire ? `<p><b>${esc(pays[choisi.id].nom)}</b> : ${esc(c.dire(choisi.id))}</p>` : '';
    if (!rendu) return decadrer();
    // Repliée d'office sur téléphone quand les catégories sont nombreuses ; le choix est retenu.
    legende.open = reglage('legende', !(mobile() && (rendu.html.match(/class="cle"/g)?.length ?? 0) > 4));
    const puces = actifs.length > 1 ? `<div class="actifs">${actifs.map(k => `<button type="button" class="outil retire" data-retire="${esc(k)}">${esc(nomCalque(k))} ×</button>`).join('')}</div>` : '';
    const note = c.note ? `<p class="source">${esc(c.note)}</p>` : '';
    legende.innerHTML = `<summary><span>${esc(c.titre)}</span>${actifs.length < MAX_CALQUES ? '<button type="button" class="outil" data-outil="plus" aria-label="Ajouter un calque">+</button>' : ''}<button type="button" class="outil" data-outil="retirer" aria-label="Retirer les calques">×</button></summary>${puces}${rendu.html}${note}${ici}`;
    legende.firstElementChild.onclick = () => regler('legende', !legende.open);
    legende.querySelectorAll('.outil').forEach(b => b.onclick = e => {
      // Le bouton agit sans replier la légende.
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.outil === 'plus') return panneauCalques();
      basculer(b.dataset.retire ?? null);
    });
    legende.ontoggle = decadrer;
    decadrer();
  }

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
  const actif = vue => document.querySelectorAll('#barre button').forEach(b => b.setAttribute('aria-current', b.dataset.vue === vue));
  function deselectionner() {
    reticule.hidden = true;
    choisi = null;
    cible = null;
    placer();
    peindre();
    map.setFilter('choisi', RIEN);
    montrerCapitale();
    map.setFilter('voisins', RIEN);
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  }
  // Fermeture demandée par la personne : on consomme aussi l'entrée d'historique.
  function fermer() {
    const ouverte = history.state?.fenetre;
    masquer();
    decadrer();
    if (ouverte) history.back();
  }
  function masquer() {
    fiche.hidden = true;
    fiche.classList.remove('plein');
    deselectionner();
    actif('globe');
  }
  fiche.querySelector('.fermer').onclick = () => fermer();
  addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
  // La fenêtre suit le doigt, puis se cale selon l'élan du geste ou la position atteinte.
  const tete = fiche.querySelector('.tete');
  let glisse = null;
  tete.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || !mobile()) return;
    e.preventDefault();
    tete.setPointerCapture(e.pointerId);
    glisse = { y: e.clientY, h: fiche.offsetHeight, max: fiche.getBoundingClientRect().bottom - 44, dernier: [e.clientY, e.timeStamp], elan: 0 };
    fiche.style.transition = 'none';
  });
  tete.addEventListener('pointermove', e => {
    if (!glisse) return;
    const [y, t] = glisse.dernier;
    if (e.timeStamp > t) glisse.elan = (e.clientY - y) / (e.timeStamp - t);
    glisse.dernier = [e.clientY, e.timeStamp];
    fiche.style.height = `${Math.max(90, Math.min(glisse.max, glisse.h + glisse.y - e.clientY))}px`;
  });
  const lacher = e => {
    if (!glisse) return;
    const { y, max, dernier, elan } = glisse, d = e.clientY - y, haute = fiche.offsetHeight, moitie = innerHeight * .64;
    // Un doigt arrêté avant de se lever ne donne plus d'élan.
    const vif = e.timeStamp - dernier[1] < 80 && Math.abs(elan) > .4 ? Math.sign(elan) : 0;
    glisse = null;
    fiche.style.transition = '';
    if (Math.abs(d) < 8) return void (fiche.style.height = '');
    const pleine = fiche.classList.contains('plein');
    const cible = vif < 0 ? 'plein' : vif > 0 ? (pleine && haute > moitie * .7 ? 'moitie' : 'fermee')
      : haute > (max + moitie) / 2 ? 'plein' : haute > moitie * .6 ? 'moitie' : 'fermee';
    fiche.classList.toggle('plein', cible === 'plein');
    fiche.style.height = '';
    if (cible === 'fermee') fermer();
  };
  tete.addEventListener('pointerup', lacher);
  tete.addEventListener('pointercancel', lacher);
  function brancher(zone) {
    zone.querySelectorAll('[data-id]').forEach(b => b.onclick = () => aller(b.dataset.id));
    zone.querySelectorAll('[data-ctx]').forEach(b => b.onclick = () => ouvrirContexte(b.dataset.ctx));
  }
  function afficher(tete, vues, active = 0, apres) {
    entete.innerHTML = tete;
    onglets.hidden = vues.length < 2;
    onglets.innerHTML = vues.map(([n], i) => `<button type="button" role="tab" data-i="${i}">${n}</button>`).join('');
    const choisir = i => {
      onglets.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-selected', k === i));
      corps.innerHTML = vues[i][1];
      corps.scrollTop = 0;
      brancher(corps);
      apres?.(i);
    };
    onglets.querySelectorAll('button').forEach(b => b.onclick = () => choisir(+b.dataset.i));
    choisir(active);
    fiche.hidden = false;
    if (!history.state?.fenetre) history.pushState({ fenetre: true }, '');
    corps.scrollTop = 0; // sans effet tant que la fenêtre était masquée
  }

  const sur = a => /^https?:\/\//.test(a?.lien);
  const LANGUES = { 'BBC News': 'en anglais', 'El País': 'en espagnol' };
  const article = a => `<li><a href="${esc(a.lien)}" target="_blank" rel="noopener noreferrer">${esc(a.titre)}<small>${esc(a.source)}${LANGUES[a.source] ? ' · ' + LANGUES[a.source] : ''}${a.aussi ? ' · aussi ' + esc(a.aussi.join(', ')) : ''} · ${quand(a.date)} ↗</small></a></li>`;
  const liste = (titres, n = 3, [un, plusieurs] = ['autre titre', 'autres titres'], l = [...titres].sort((a, b) => !!LANGUES[a.source] - !!LANGUES[b.source])) => `<ul class="articles">${l.slice(0, n).map(article).join('')}</ul>${l.length > n
    ? `<details><summary>Voir ${l.length - n} ${l.length - n > 1 ? plusieurs : un}</summary><ul class="articles">${l.slice(n).map(article).join('')}</ul></details>` : ''}`;
  const analysesDe = id => uniques((actus?.analyses ?? []).filter(a => a.pays.includes(id) && sur(a))).slice(0, 12);
  const fond = (l, titre = 'Pour comprendre') => l.length ? `<div class="fond"><h4>${titre}</h4>${liste(l, 2, ['autre analyse', 'autres analyses'])}</div>` : '';
  const uniques = l => [...new Map(l.map(a => [`${a.source}|${norm(a.titre)}`, a])).values()];
  const parLien = () => new Map(uniques((actus?.articles ?? []).filter(sur)).map(a => [a.lien, a]));
  const puces = (ids, sauf) => `<div class="puces">${ids.filter(id => pays[id] && id !== sauf).map(id => `<button type="button" class="puce" data-id="${id}">${esc(pays[id].nom)}</button>`).join('')}</div>`;

  const motifs = acteurs.map(([nom, mots, role]) => [nom, new RegExp(`(?<![\\p{L}\\p{N}])(?:${mots})(?![\\p{L}\\p{N}])`, 'u'), role]);
  function lesActeurs(ids, titres) {
    const cites = motifs.filter(([, re]) => titres.some(a => re.test(a.titre))).map(([nom, , role]) => `<dt>${esc(nom)}</dt><dd>${esc(role)}</dd>`);
    const etats = ids.filter(id => pays[id]).map(id => {
      const p = pays[id], d = dyn.pays[id] ?? {};
      const tetes = [...new Set([d.etat?.nom, d.gouvernement?.nom].filter(Boolean))].join(', ');
      const groupes = alliancesDe[id]?.join(', ');
      return `<dt>${esc(p.nom)}</dt><dd>${esc([SYSTEMES[p.systeme]?.[1], tetes].filter(Boolean).join(' · '))}${groupes ? `<br><small>${esc(groupes)}</small>` : ''}</dd>`;
    });
    return `<details class="acteurs"><summary>Les acteurs</summary><dl>${cites.join('')}${etats.join('')}</dl></details>`;
  }
  /* ---------- Contextes : relations sous tension et territoires disputés ---------- */
  const contexte = new Map(contextes.map(c => [c.id, c]));
  const contextesDe = id => contextes.filter(c => c.pays.includes(id));
  const lienSource = t => `<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(t)}" target="_blank" rel="noopener noreferrer">${esc(t.replace(/_/g, ' '))} ↗</a>`;
  // Le fil : ce que la presse en dit depuis trente jours, du plus récent au plus ancien.
  function filDe(c) {
    const tout = (actus?.fils?.[c.id] ?? []).filter(sur), l = tout.filter(a => !a.repris);
    const ligne_ = a => {
      const autres = [...new Set(tout.filter(x => x.repris === a.lien).map(x => x.source))].filter(x => x !== a.source);
      return article(autres.length ? { ...a, source: a.source, aussi: autres } : a);
    };
    if (!l.length) return '<h4>Le fil</h4><p class="source">Aucun titre récent sur ce sujet.</p>';
    const bloc_ = x => `<ul class="articles">${x.map(ligne_).join('')}</ul>`;
    return `<h4>Le fil · ${l.length} information${l.length > 1 ? 's' : ''} sur 30 jours</h4>${bloc_(l.slice(0, 3))}${l.length > 3
      ? `<details><summary>Voir la suite (${l.length - 3})</summary>${bloc_(l.slice(3))}</details>` : ''}`;
  }
  function detail(c) {
    const liste = (titre, l) => l.length ? `<h4>${titre}</h4><dl>${l.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '';
    const texte = (titre, t) => t ? `<h4>${titre}</h4><p>${esc(t)}</p>` : '';
    return liste(c.zone ? 'Situation' : 'Qui', c.qui) + texte(c.zone ? 'Histoire' : 'Pourquoi', c.pourquoi) + liste('Les étapes', c.reperes) + texte('Où on en est', c.maintenant) + filDe(c) +
      (Date.now() - new Date(c.maj) > 60 * 864e5 ? '<p class="note">Texte de plus de deux mois : à lire avec recul, le fil ci-dessus est plus récent.</p>' : '') +
      `<p class="source">État au ${new Date(c.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}. D'après Wikipédia (en anglais) : ${c.sources.map(lienSource).join(', ')}.</p>`;
  }
  const bloc = (c, prefixe = 'Contexte · ') => `<details class="contexte"><summary>${prefixe}${esc(c.titre)}</summary>${detail(c)}</details>`;
  function ouvrirContexte(id, ll) {
    const c = contexte.get(id);
    masquer();
    afficher(`<div><h2>${esc(c.titre)}</h2><p>${c.zone ? 'Territoire disputé' : 'Contexte'}</p></div>`,
      [['', `<div class="contexte">${detail(c)}</div>${puces(c.pays)}`]]);
    if (ll && mobile()) cadrer(ll);
  }
  // Le trait d'une frontière commune : les segments du premier pays qui longent le second.
  const anneaux = id => geo.features.filter(f => f.properties.id === id)
    .flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat());
  function frontiere([a, b]) {
    const case_ = (x, y) => `${Math.round(x * 20)},${Math.round(y * 20)}`, grilleB = new Set();
    for (const [x, y] of anneaux(b).flat()) for (const i of [-.05, 0, .05]) for (const j of [-.05, 0, .05]) grilleB.add(case_(x + i, y + j));
    return anneaux(a).flatMap(r => r.slice(1).map((p, i) => [r[i], p]).filter(s => s.every(([x, y]) => grilleB.has(case_(x, y)))));
  }
  const tensions = collection(contextes.filter(c => c.frontiere)
    .map(c => ({ type: 'Feature', properties: { id: c.id }, geometry: { type: 'MultiLineString', coordinates: frontiere(c.frontiere) } })));
  let montrerTensions = reglage('tensions', true);
  const COUCHES_TENSIONS = ['zones-fond', 'zones-trait', 'tensions'];
  function poserTensions() {
    const c = document.createElement('canvas').getContext('2d');
    c.canvas.width = c.canvas.height = 8;
    c.strokeStyle = 'rgba(255,159,28,.9)';
    c.lineWidth = 1.6;
    c.beginPath();
    for (const d of [-8, 0, 8]) { c.moveTo(d, 8); c.lineTo(d + 8, 0); }
    c.stroke();
    map.addImage('hachures', c.getImageData(0, 0, 8, 8));
    map.addSource('zones', { type: 'geojson', data: zones });
    map.addSource('tensions', { type: 'geojson', data: tensions });
    map.addLayer({ id: 'zones-neutre', type: 'fill', source: 'zones', paint: { 'fill-color': '#39424f' } }, 'voisins');
    map.addLayer({ id: 'zones-fond', type: 'fill', source: 'zones', paint: { 'fill-pattern': 'hachures' } }, 'voisins');
    map.addLayer({ id: 'zones-trait', type: 'line', source: 'zones', paint: { 'line-color': '#ff9f1c', 'line-width': 1.2, 'line-dasharray': [2, 2] } }, 'voisins');
    map.addLayer({ id: 'tensions', type: 'line', source: 'tensions', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ff9f1c', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 4.5] } }, 'voisins');
    voirTensions();
    neutraliser();
    if (empireZones) {
      map.addSource('empire-zones', { type: 'geojson', data: empireZones });
      map.addLayer({ id: 'empire-zones', type: 'fill', source: 'empire-zones', layout: { visibility: 'none' } }, 'voisins');
      map.addLayer({ id: 'empire-points', type: 'circle', source: 'empire-zones', layout: { visibility: 'none' },
        paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3, 5, 6], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1 } }, 'voisins');
      peindre();
    }
  }
  // Un territoire disputé ne prend la couleur d'aucun camp.
  const neutraliser = () => map.getLayer('zones-neutre') && map.setLayoutProperty('zones-neutre', 'visibility', calque ? 'visible' : 'none');
  const voirTensions = () => COUCHES_TENSIONS.forEach(l => map.setLayoutProperty(l, 'visibility', montrerTensions ? 'visible' : 'none'));
  // Les contextes touchés sous le doigt.
  const touches = ({ x, y }) => map.getLayer('tensions') ? [...new Set([...map.queryRenderedFeatures([x, y], { layers: ['zones-fond'] }),
    ...map.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: ['tensions'] })].map(f => f.properties.id))] : [];

  // Une carte par événement : un titre, les autres repliés, l'analyse liée en dessous.
  function carte(e, index, placees, avecPays, ici, sansTheme) {
    const titres = e.liens.map(l => index.get(l)).filter(Boolean);
    if (!titres.length) return '';
    titres.sort((a, b) => (b.titre === e.titre) - (a.titre === e.titre) || b.date - a.date);
    const liees = (actus.analyses ?? []).filter(a => sur(a) && a.theme === e.theme && !placees.has(a.lien) && a.pays.some(p => e.pays.includes(p))).slice(0, 1);
    liees.forEach(a => placees.add(a.lien));
    return `<article class="evt ${e.couleur}"><div class="meta"><span>${nouveaute(e) ? `<b class="neuf">${nouveaute(e)}</b> ` : ''}${sansTheme ? '' : `${ICONES[e.theme] ?? ''} ${esc(e.theme)}`}</span><span>${e.medias} média${e.medias > 1 ? 's' : ''} · ${ilya(e.date)}</span></div>
      ${liste(titres, 1)}${avecPays ? puces(e.pays, ici) : ''}${lesActeurs(e.pays, titres)}${fond(liees)}</article>`;
  }
  // Guerre au long cours : ses événements sont réunis à part pour ne pas occuper la une chaque jour.
  const MILITAIRE = ['Conflit armé', 'Accord et diplomatie', 'Crise diplomatique'];
  const dossierDe = e => MILITAIRE.includes(e.theme) && dossiers.find(d => e.pays.includes(d.coeur) && e.pays.every(p => d.pays.includes(p)));
  function carteDossier(d, evts, index, placees) {
    const titres = evts.flatMap(e => e.liens).map(l => index.get(l)).filter(Boolean).sort((a, b) => b.date - a.date);
    if (!titres.length) return '';
    const liees = (actus.analyses ?? []).filter(a => sur(a) && !placees.has(a.lien) && a.pays.includes(d.coeur));
    liees.forEach(a => placees.add(a.lien));
    const medias = new Set(titres.map(a => a.source)).size;
    return `<article class="evt dossier ${evts.some(e => e.couleur === 'rouge') ? 'rouge' : 'jaune'}"><div class="meta"><span>◆ ${esc(d.nom)}</span><span>${titres.length} titre${titres.length > 1 ? 's' : ''} · ${medias} média${medias > 1 ? 's' : ''} en 48 h</span></div>
      ${contexte.has(d.contexte) ? bloc(contexte.get(d.contexte)) : `<p class="depuis">${esc(d.depuis)}</p>`}<p class="dernier">Dernier développement</p>${liste(titres, 1)}${puces([d.coeur])}${lesActeurs(d.pays, titres)}${fond(liees)}</article>`;
  }
  // Chronologie : un fait marquant par jour, daté, dit en toutes lettres.
  function frise(id) {
    const h = actus?.historique ?? {}, jours = Object.keys(h).sort(), vus = new Set();
    const faits = [...jours].reverse().map(j => [j, h[j][id]]).filter(([, e]) => sur(e) && !vus.has(e.titre) && vus.add(e.titre));
    if (!faits.length) return '';
    const date = (j, mois = 'short') => new Date(j).toLocaleDateString('fr-FR', { day: 'numeric', month: mois, timeZone: 'UTC' });
    const liste_ = l => `<ol class="chrono">${l.map(([j, e]) => `<li class="${e.couleur}"><time datetime="${j}">${date(j)}</time><a href="${esc(e.lien)}" target="_blank" rel="noopener noreferrer">${esc(e.titre)}<small>${esc(e.theme)} ↗</small></a></li>`).join('')}</ol>`;
    return `<h3>Chronologie</h3><p class="source">Un fait par jour signalé, depuis le ${date(jours[0], 'long')} (30 jours au maximum).</p>${liste_(faits.slice(0, 5))}${faits.length > 5
      ? `<details><summary>Jours précédents (${faits.length - 5})</summary>${liste_(faits.slice(5))}</details>` : ''}`;
  }
  function vueActus(id) {
    const index = parLien(), placees = new Set();
    const evts = (actus?.evenements ?? []).filter(e => e.pays.includes(id));
    const pris = new Set(evts.flatMap(e => e.liens));
    const reste = [...index.values()].filter(a => a.pays.includes(id) && !pris.has(a.lien));
    const rappels = reste.filter(a => a.theme === 'Rappels et histoire'), autres = reste.filter(a => a.theme !== 'Rappels et histoire');
    const cartes = evts.map(e => carte(e, index, placees, e.pays.length > 1, id)).join('');
    const restantes = analysesDe(id).filter(a => !placees.has(a.lien));
    return [cartes, autres.length ? `<h3>Autres titres</h3>${liste(autres, 2)}` : '',
      rappels.length ? `<h3>Rappels et histoire</h3>${liste(rappels, 1)}` : '', fond(restantes, placees.size ? 'Pour aller plus loin' : undefined),
      !cartes && !reste.length ? `<p class="source">${actus ? 'Aucun titre sur ce pays depuis 48 h.' : 'Actualités indisponibles.'}</p>` : '', frise(id)].join('');
  }
  function vuePays(id) {
    const p = pays[id], d = dyn.pays[id] ?? {};
    const rang = (m, t) => m.has(id) ? ` · ${m.get(id) === 1 ? '1er' : m.get(id) + 'e'} ${t}` : '';
    // Chaque dirigeant dit qui le confirme, ou signale que l'ONU en indique un autre.
    const elu = x => x.elu && !['Parti unique', 'Junte militaire'].includes(casDe(id)) ? x.elu : null;
    // Élu : l'année de l'élection. Sinon : l'année d'arrivée au pouvoir. Jamais les deux.
    const dates = x => {
      const t = elu(x) ? `élection en ${elu(x)}` : x.depuis && `au pouvoir depuis ${x.depuis}`;
      return t ? `<br><small>${esc(t)}</small>` : '';
    };
    const partiDe = x => {
      if (!x.parti && SANS_PARTIS[id] && !/^(roi|prince|émir|sultan)/i.test(x.fonction ?? '')) return SANS_PARTIS[id];
      if (!x.parti) return /^(roi|reine|prince|princesse|coprince|sultan|émir|empereur|grand-duc|pape|direction|renouvelés|Bosniaque)/i.test(x.fonction ?? '') ? null : 'parti non précisé par les sources';
      if (/^(indépendant|non-partisanisme)$/i.test(x.parti)) return 'sans parti';
      return `${x.parti} (${partis[x.parti] ?? 'orientation non classée'})`;
    };
    const chef = x => x && `${esc(x.nom)}<br><small>${esc([x.fonction && titreCourt(x.fonction), partiDe(x)].filter(Boolean).join(' · '))}</small>${dates(x)}`;
    const an = x => `<small>(${esc(x.an)})</small>`;
    const sys = SYSTEMES[p.systeme];
    const precision = sys?.[2] ?? POUVOIRS[id];
    const lignes = [['Système', sys ? `${sys[1]}${precision ? `<br><small>${precision}</small>` : ''}` : ''],
      ['Forme', esc((p.onu ? p.forme : p.regime) ?? '')]];
    const { etat: e, gouvernement: g } = d;
    if (e && g && e.nom === g.nom) lignes.push(["Chef de l'État et du gouvernement", chef({ ...e, parti: e.parti ?? g.parti })]);
    else {
      if (e || p.onu) lignes.push(["Chef de l'État", chef(e) || '<small>donnée manquante</small>']);
      if (g || p.onu) lignes.push(['Chef du gouvernement', chef(g) || `<small>${SANS_POSTE.includes(id) ? 'pas de poste distinct' : 'donnée manquante'}</small>`]);
    }
    if (d.premier) lignes.push(['Premier ministre', esc(d.premier)]);
    const tuile = (nom, valeur, detail) => `<div><span>${nom}</span><b>${valeur}</b><small>${detail}</small></div>`;
    const fiabilite = x => `${x.recoupe ? '<br>Banque mondiale, confirmé par le FMI' : '<br>Banque mondiale seule'}${x.estimation ? `<br>${esc(x.estimation.an)} : ${dec.format(x.estimation.v)} % (estim. FMI)` : ''}`;
    const tuiles = [
      d.population && tuile('Population', (d.population.v < 1e6 ? entier : nf).format(d.population.v), `${esc(d.population.an)}${rang(rangPop, 'mondial')}`),
      parHab(d) && tuile('PIB par habitant', `${entier.format(converti(parHab(d), d.pib.an))} ${monnaie(d.pib.an)}`, `${esc(d.pib.an)}${rang(rangHab, 'mondial')}`),
      d.pib && tuile('PIB', `${grand(converti(d.pib.v, d.pib.an))} ${monnaie(d.pib.an)}`, `${esc(d.pib.an)}${rang(rangPib, 'mondial')}`),
      d.esperance && tuile('Espérance de vie', `${dec.format(d.esperance.v)} ans`, `${esc(d.esperance.an)}${rang(rangVie, 'mondial')}`),
      d.dette && tuile('Dette publique', `${entier.format(d.dette.v)} % du PIB`, `${esc(d.dette.an)}<br>${d.dette.recoupe ? 'confirmé Eurostat' : 'source FMI'}`),
      // L'inflation n'apparaît que lorsqu'elle signale une crise.
      Math.max(d.inflation?.v ?? 0, d.inflation?.estimation?.v ?? 0) >= 10 && tuile('Inflation', `${dec.format(d.inflation.v)} %`, `moyenne ${esc(d.inflation.an)}${fiabilite(d.inflation)}`),
      d.chomage && tuile('Chômage', `${dec.format(d.chomage.v)} %`, `${esc(d.chomage.an)}${fiabilite(d.chomage)}`),
    ].filter(Boolean).join('');
    const suite = [];
    if (p.superficie > 0) suite.push(['Superficie', `${entier.format(p.superficie)} km²${d.population ? ` <small>· ${entier.format(d.population.v / p.superficie)} hab./km²</small>` : ''}`]);
    suite.push(['Religions', [p.statut && `<b>${esc(p.statut)}</b>`, p.religions && esc(p.religions).replace(/\n/g, '<br>')].filter(Boolean).join('<br>')]);
    if (p.fete) suite.push(['Fête nationale', `${dateFete(p.fete)}${p.histoire ? `<br><small>${esc(p.histoire)}</small>` : ''}`]);
    if (alliancesDe[id]) suite.push(['Alliances', esc(alliancesDe[id].join(', '))]);
    if (id !== 'FRA' && passe(id)) suite.unshift(['Lien avec la France', esc(passe(id))]);
    const n = nucleaire?.pays[id];
    if (n) suite.unshift(['Arme nucléaire', `<b>${entier.format(n.total)} ogives</b><br><small>dont ${entier.format(n.stock)} en stock militaire${n.deployees ? `, parmi lesquelles ${entier.format(n.deployees)} déployées` : ''} · estimation SIPRI, janvier ${esc(nucleaire.date.slice(0, 4))}${n.note ? ' · ' + esc(n.note) : ''}</small>`]);
    const tableau = l => `<dl>${l.filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    if (p.capitale) lignes.unshift(['Capitale', esc(p.capitale)]);
    return `<h3>Pouvoir</h3>${tableau(lignes)}${tuiles ? `<h3>Chiffres clés</h3><div class="tuiles">${tuiles}</div>` : ''}<h3>Repères</h3>${tableau(suite)}
      ${p.voisins?.length ? `<h3>Pays voisins (${p.voisins.length})</h3>${puces(p.voisins)}` : '<h3>Pays voisins</h3><p class="source">Aucune frontière terrestre.</p>'}
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <details><summary>ⓘ Sources</summary><p class="source">${dyn.maj ? `Données des fiches relevées le ${new Date(dyn.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}. ` : ''}Système et forme de l\'État, religion officielle ou laïcité : Wikipédia. Fêtes nationales : France Diplomatie, à défaut Wikipédia. Lien avec la France : repères établis par l’appli, en partie confirmés par des sources publiques. Courants religieux : Pew Research 2020 (repris par Wikipédia), à partir de 10 % de la population. Chiffres : Banque mondiale. Arme nucléaire : SIPRI Yearbook (estimations, la plupart des États ne déclarant pas leurs ogives). Dates de prise de fonctions : Wikidata. Dernières présidentielles : Wikipédia. Orientation des partis : repère indicatif propre à l\'appli, d\'après Wikidata. Dirigeants : Wikipédia, recoupés avec la liste du Protocole de l\'ONU et les fiches de France Diplomatie.</p></details>`;
  }
  // Sur téléphone, ce qui est visé reste visible entre le haut de l'écran et la fenêtre.
  function cadrer(ll, zoom = map.getZoom(), duree = 700) {
    const legende = $('#legende'), haut = Math.max(document.querySelector('header').offsetHeight, legende.hidden ? 0 : legende.offsetTop + legende.offsetHeight);
    // Une marge de carte plutôt qu'un décalage : sur un globe, elle seule place le point exactement.
    const marge = mobile() ? { top: haut, bottom: Math.max(0, map.getContainer().clientHeight - fiche.offsetTop), left: 0, right: 0 } : SANS_MARGE;
    map.easeTo({ center: ll, zoom, padding: marge, duration: mouvement ? duree : 0 });
  }
  const SANS_MARGE = { top: 0, bottom: 0, left: 0, right: 0 };
  function ouvrir(id, ll, zoom) {
    const p = pays[id], a = notif(id), fete = p.fete === jour();
    // La carte se centre toujours sur la capitale, quel que soit l'endroit touché.
    choisi = { id, ll: p.cap ?? ll ?? point(id), zoom, depuis: Date.now() };
    cible = id;
    lirePays(id);
    reticule.firstElementChild.textContent = p.nom;
    placer();
    peindre();
    map.setFilter('choisi', ['==', ['get', 'id'], id]);
    montrerCapitale(p);
    map.setFilter('voisins', dans(p.voisins ?? []));
    reticule.hidden = true;
    void reticule.offsetWidth; // relance l'animation
    reticule.hidden = false;
    suivreReticule();
    actif(null);
    const badges = [a && `<span class="badge ${a.couleur}">${esc(a.theme)}</span>`,
      fete && '<span class="badge fete">★ Fête nationale</span>'].filter(Boolean).join(' ');
    const bandeau = fete ? `<p class="bandeau">🎉 <b>Fête nationale, ${dateFete(p.fete)}.</b> ${esc(p.histoire ?? '')}</p>` : '';
    const crises = contextesDe(id);
    const dossier = crises.length === 1 ? bloc(crises[0], '').replace('<details', '<details open') : crises.map(c => bloc(c, '')).join('');
    afficher(`<img src="flags/${p.code}.svg" alt="Drapeau"><div><h2>${esc(p.nom)}</h2><p>${esc(p.region ?? '')}</p>${badges}</div>`,
      [['Actus', bandeau + vueActus(id)], ['Pays', vuePays(id)], ...(crises.length ? [['Contexte', dossier]] : [])], a || fete || analysesDe(id).length ? 0 : 1);
    history.replaceState(history.state, '', '#' + id); // l'adresse se partage
    cadrer(choisi.ll, zoom, zoom ? 900 : 700);
  }
  function aller(id) {
    const p = pays[id];
    ouvrir(id, undefined, p.superficie < 3000 ? 6 : p.superficie < 100000 ? 4.5 : p.superficie < 2e6 ? 3 : 2);
  }
  // Lien direct vers un pays : la page garde une entrée sans fenêtre pour le retour.
  const depuisAdresse = () => {
    const id = location.hash.slice(1);
    if (!pays[id]) return;
    history.replaceState(null, '', location.pathname + location.search);
    aller(id);
  };
  addEventListener('popstate', e => {
    if (e.state?.fenetre) return;
    if (!fiche.hidden) { masquer(); decadrer(); history.replaceState(null, '', location.pathname + location.search); }
    else depuisAdresse();
  });

  map.on('click', e => {
    const { x, y } = e.point, r = 14, layers = ['petits', 'terres'];
    const sous = map.queryRenderedFeatures(e.point, { layers });
    const autour = map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers });
    const ids = [...new Set([...sous, ...autour].map(f => f.properties.id))].filter(id => pays[id]);
    const direct = sous.map(f => f.properties.id).find(id => pays[id]);
    const ctx = touches(e.point);
    // De près, toucher un trait ou une zone ouvre son contexte ; de loin, on laisse le choix.
    if (ctx.length === 1 && (map.getZoom() >= 3 || !ids.length)) return ouvrirContexte(ctx[0], [e.lngLat.lng, e.lngLat.lat]);
    if (!ids.length && !ctx.length) return fermer();
    if (!ctx.length && (ids.length === 1 || (map.getZoom() >= 5 && direct))) return ouvrir(direct ?? ids[0], [e.lngLat.lng, e.lngLat.lat]);
    masquer();
    afficher(`<div><h2>${ctx.length ? 'Que voir ?' : 'Quel pays ?'}</h2></div>`, [['', ctx.map(id => `<button type="button" class="choix tension" data-ctx="${id}">${esc(contexte.get(id).titre)}<small>contexte</small></button>`).join('')
      + ids.slice(0, 8).map(id => `<button type="button" class="choix" data-id="${id}">${esc(pays[id].nom)}</button>`).join('')]]);
    if (mobile()) cadrer([e.lngLat.lng, e.lngLat.lat]);
  });

  /* ---------- Barre du bas ---------- */
  function lePoint() {
    const index = parLien(), placees = new Set();
    const evts = (actus?.evenements ?? []).filter(e => !masquees.has(e.couleur));
    const suivis = new Map();
    for (const e of evts) { const d = dossierDe(e); if (d) suivis.set(d, [...suivis.get(d) ?? [], e]); }
    const longs = [...suivis].map(([d, l]) => carteDossier(d, l, index, placees)).join('');
    // La une, rangée par thème dans l'ordre du fait le plus marquant de chacun ; les guerres suivies vont avec les conflits.
    const une = evts.filter(e => !dossierDe(e)), GUERRE = 'Conflit armé';
    const themes = [...new Set(evts.filter(e => dossierDe(e) || une.includes(e)).map(e => dossierDe(e) ? GUERRE : e.theme))];
    const parTheme = themes.map(t => {
      const l = (t === GUERRE ? longs : '') + une.filter(e => e.theme === t).map(e => carte(e, index, placees, true, undefined, true)).join('');
      if (!l) return null;
      const n = l.split('<article ').length - 1;
      const couleur = l.includes('rouge">') ? 'rouge' : /(?:jaune|bleu|vert)(?=">)/.exec(l)?.[0] ?? 'neutre';
      return [couleur, `${ICONES[t] ?? ''} ${esc(t)} (${n})`, l];
    }).filter(Boolean).map(([c, nom, l]) => `<details class="theme ${c}"><summary>${nom}</summary>${l}</details>`).join('');
    // Hors radar : tout ce qui n'est pas dans la une, rangé par continent. Aucun titre ne reste entre les deux.
    const vus = new Set(evts.flatMap(e => e.liens));
    const reste = [...index.values()].filter(a => !vus.has(a.lien));
    const rubrique = (nom, cartes) => cartes.length ? `<details class="continent"><summary>${nom} (${cartes.length})</summary>${cartes.join('')}</details>` : '';
    const horsRadar = REGIONS.map(r => rubrique(r, [...new Set(reste.flatMap(a => a.pays))].filter(id => pays[id]?.region === r).map(id => {
      const titres = reste.filter(a => a.pays.includes(id) && !vus.has(a.lien)).sort((a, b) => b.date - a.date);
      if (!titres.length) return '';
      titres.forEach(a => vus.add(a.lien));
      return `<article class="evt ${notif(id)?.couleur ?? 'neutre'}"><div class="puces">${puces([id])}</div>${liste(titres, 1)}${lesActeurs([id], titres)}</article>`;
    }).filter(Boolean))).join('');
    const sansPays = reste.filter(a => !vus.has(a.lien));
    const divers = sansPays.length ? rubrique('Sans pays', [`<article class="evt neutre">${liste(sansPays, 1)}</article>`]) : '';
    const fetes = fetesDans(8).map(id => `<button type="button" class="choix" data-id="${id}">${pays[id].fete === jour() ? '🎉' : '★'} ${esc(pays[id].nom)}<small>${pays[id].fete === jour() ? "aujourd'hui" : dateFete(pays[id].fete)}</small></button>`).join('');
    const panne = (actus?.sources ?? []).filter(s => s.erreur).map(s => s.nom);
    const pied = `<p class="source">${actus ? 'Collecte du ' + quand(actus.maj) + '.' : 'Actualités indisponibles.'}${panne.length ? ' Sources en échec : ' + esc(panne.join(', ')) + '.' : ''}</p>`;
    const importants = faitsMajeurs();
    afficher(`<div><h2>Actualités</h2><p>${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>`, [
      ['Important', titresSeuls(importants) || '<p class="source">Aucun fait majeur depuis 48 h.</p>'],
      ['Une', (parTheme || '<p class="source">Aucun événement pour le moment.</p>') + pied],
      ['Hors radar', horsRadar + divers || '<p class="source">Tous les titres sont dans la une.</p>'],
      ['Fêtes', fetes || '<p class="source">Aucune fête nationale dans les huit prochains jours.</p>'],
    ], importants.length ? 0 : 1, () => brancherTitres(corps));
  }
  function panneauCalques() {
    const bouton = (cle, nom) => `<button type="button" class="puce" data-calque="${esc(cle)}" aria-pressed="${cle ? actifs.includes(cle) : !actifs.length}"${cle && plein(cle) ? ' disabled' : ''}>${esc(nom)}</button>`;
    const grille = (l, n = 2) => `<div class="grille g${n}">${l.map(([k, nom]) => bouton(k, nom)).join('')}</div>`;
    const angles = Object.entries(ANGLES).map(([angle, l]) => `<h3>${angle}</h3>${grille(Object.entries(l).map(([k, c]) => [k, c.titre]))}`).join('');
    const unions = `<h3>Alliances et organisations</h3>${grille(Object.keys(alliances).map(n => ['a:' + n, n]), 3)}`;
    const bascule = (attr, val, nom, on, classe = '') => `<button type="button" class="puce ${classe}" data-${attr}="${val}" aria-pressed="${on}">${nom}</button>`;
    afficher('<div><h2>Calques</h2><p>Ce que montre le globe</p></div>', [['', `<p class="source">Jusqu’à 3 calques superposés : des alliances, et au plus une carte thématique. Touchez un calque coché pour le retirer.</p>${grille([['', 'Actualité (par défaut)']], 1)}${unions}${angles}
      <h3>Notifications affichées</h3><div class="bascule">${Object.entries(COULEURS).map(([c, [, n]]) => bascule('couleur', c, '● ' + n, !masquees.has(c), c)).join('')}</div>
      <h3>Affichage</h3><div class="bascule">${bascule('option', 'muette', 'Noms des pays', !muette)}${bascule('option', 'tensions', 'Tensions et litiges', montrerTensions)}</div>
      <p class="source">Trait orange : une relation sous tension entre deux voisins. Hachures : un territoire disputé. Touchez-les pour le contexte.</p>`]]);
    corps.querySelectorAll('[data-calque]').forEach(b => b.onclick = () => {
      basculer(b.dataset.calque);
      fermer();
    });
    corps.querySelectorAll('[data-couleur]').forEach(b => b.onclick = () => {
      const c = b.dataset.couleur;
      masquees.has(c) ? masquees.delete(c) : masquees.add(c);
      b.setAttribute('aria-pressed', !masquees.has(c));
      regler('masquees', [...masquees]);
      dessiner();
    });
    corps.querySelectorAll('[data-option]').forEach(b => b.onclick = () => {
      if (b.dataset.option === 'muette') { muette = !muette; regler('muette', muette); placer(); b.setAttribute('aria-pressed', !muette); }
      else if (b.dataset.option === 'tensions') { montrerTensions = !montrerTensions; regler('tensions', montrerTensions); voirTensions(); b.setAttribute('aria-pressed', montrerTensions); }
    });
  }
  function chercher() {
    const tous = Object.keys(pays).filter(id => pays[id].onu || pays[id].regime && pays[id].capitale).sort((a, b) => pays[a].nom.localeCompare(pays[b].nom, 'fr'));
    const bouton = id => `<button type="button" class="choix" data-id="${id}">${esc(pays[id].nom)}<small>${esc(pays[id].capitale)}</small></button>`;
    const parRegion = () => REGIONS.map(r => {
      const l = tous.filter(id => pays[id].onu && pays[id].region === r);
      return `<details><summary>${r} (${l.length})</summary>${l.map(bouton).join('')}</details>`;
    }).join('');
    // On cherche en début de mot : « usa » ne doit pas trouver Jérusalem ni Lusaka.
    const commence = (texte, q) => ` ${norm(texte)}`.includes(` ${q}`);
    const trouver = q => !q ? [] : tous.filter(id => commence(pays[id].nom, q) || commence(pays[id].capitale, q) || commence(AUTRES_NOMS[id] ?? '', q))
      .sort((a, b) => norm(pays[b].nom).startsWith(q) - norm(pays[a].nom).startsWith(q)).slice(0, 20);
    afficher('<div><h2>Pays</h2><p>Par nom ou capitale</p></div>', [['', `<input id="recherche" type="search" placeholder="Rechercher un pays ou une capitale" autocomplete="off" aria-label="Rechercher"><div id="resultats">${parRegion()}</div>`]]);
    fiche.classList.add('plein');
    const champ = $('#recherche'), zone = $('#resultats');
    brancher(zone);
    champ.oninput = () => {
      const q = norm(champ.value.trim());
      zone.innerHTML = q ? trouver(q).map(bouton).join('') || '<p class="source">Aucun pays trouvé.</p>' : parRegion();
      brancher(zone);
    };
    champ.onkeydown = e => { const [id] = trouver(norm(champ.value.trim())); if (e.key === 'Enter' && champ.value.trim() && id) { champ.blur(); fiche.classList.remove('plein'); aller(id); } };
  }
  const VUES = { globe: () => { fermer(); map.easeTo({ zoom: mobile() ? 1.3 : 2, padding: marge(), duration: mouvement ? 700 : 0 }); }, point: lePoint, calques: panneauCalques, chercher };
  document.querySelectorAll('#barre button').forEach(b => b.onclick = () => {
    const vue = b.dataset.vue, ouverte = b.getAttribute('aria-current') === 'true' && !fiche.hidden;
    fiche.classList.remove('plein');
    if (ouverte && vue !== 'globe') return fermer();
    deselectionner();
    VUES[vue]();
    actif(vue);
  });
  actif('globe');

  // La légende du globe : ce que veulent dire les points, les traits et les zones.
  $('#cle-liste').innerHTML = [...Object.values(COULEURS).map(([c, n]) => `<div><i style="--c:${c}"></i>${esc(n)}</div>`),
    '<div><i style="--c:#cdeff7"></i>Actualité sans alerte (en zoomant)</div>', '<div><i class="lien"></i>Deux pays, un même événement</div>',
    '<div><i class="fete">★</i>Fête nationale</div>', '<div><i class="trait"></i>Relation sous tension</div>', '<div><i class="zone"></i>Territoire disputé</div>'].join('');

  addEventListener('online', () => dessiner());
  addEventListener('offline', () => dessiner());

  map.on('load', () => {
    poserTensions();
    peindre();
    dessiner();
    depuisAdresse();
  });
  // Actualités relues au retour sur l'application et toutes les 15 minutes à l'écran.
  async function rafraichir() {
    if (document.visibilityState !== 'visible' || Date.now() - chargeA < 6e5) return;
    // Les fiches et l'application ne sont lues qu'au démarrage : après douze heures, on repart de zéro.
    if (navigator.onLine && Date.now() - ouverteA > 432e5) return location.reload();
    chargeA = Date.now();
    const neuf = await chargerActus();
    if (neuf) { actus = neuf; noter(true); peindre(); dessiner(); }
  }
  document.addEventListener('visibilitychange', rafraichir);
  setInterval(rafraichir, 9e5);
  // iOS réduit la page quand le clavier s'ouvre et ne la rétablit pas toujours : on la remet en place.
  const recadrer = () => {
    if (document.activeElement?.matches('input')) return;
    const racine = document.documentElement;
    scrollTo(0, 0);
    racine.style.height = '101%';
    requestAnimationFrame(() => {
      racine.style.height = ''; map.resize();
      // La page vient de changer de taille pendant l'ouverture d'un pays : on le replace.
      if (!fiche.hidden && choisi && mobile() && Date.now() - choisi.depuis < 2000) cadrer(choisi.ll, choisi.zoom, 0);
    });
  };
  document.addEventListener('focusout', () => setTimeout(recadrer, 300));
  window.visualViewport?.addEventListener('resize', recadrer);
  addEventListener('pageshow', recadrer);
  $('#barre').addEventListener('click', () => { document.activeElement?.blur(); setTimeout(recadrer, 300); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
})().catch(e => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;top:40px;left:20px">Chargement impossible. Rechargez la page.</p>');
});
