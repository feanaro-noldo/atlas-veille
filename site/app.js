const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, notation: 'compact', compactDisplay: 'long' });
const norm = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const mouvement = !matchMedia('(prefers-reduced-motion: reduce)').matches;

(async () => {
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
  const [geo, pays, alliances, dyn] = await Promise.all([
    json('data/frontieres.geojson'), json('data/pays.json'), json('data/alliances.json'),
    json('data/dynamique.json').catch(() => ({ pays: {} })),
  ]);
  const petits = { type: 'FeatureCollection', features: Object.entries(pays)
    .filter(([, p]) => p.superficie < 3000)
    .map(([id, p]) => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) };

  const map = new maplibregl.Map({
    container: 'globe', center: [8, 30], zoom: innerWidth < 700 ? 1.2 : 2, maxZoom: 9,
    attributionControl: { compact: true, customAttribution: 'Natural Earth' }, dragRotate: false,
    style: {
      version: 8, projection: { type: 'globe' },
      sources: { pays: { type: 'geojson', data: geo }, petits: { type: 'geojson', data: petits } },
      layers: [
        { id: 'mer', type: 'background', paint: { 'background-color': '#071a2b' } },
        { id: 'terres', type: 'fill', source: 'pays', paint: { 'fill-color': '#10324a' } },
        { id: 'membres', type: 'fill', source: 'pays', filter: ['in', ['get', 'id'], ['literal', []]], paint: { 'fill-color': '#ffb02e', 'fill-opacity': .55 } },
        { id: 'choisi', type: 'fill', source: 'pays', filter: ['==', ['get', 'id'], '-'], paint: { 'fill-color': '#2fd6e8', 'fill-opacity': .4 } },
        { id: 'frontieres', type: 'line', source: 'pays', paint: { 'line-color': '#2fd6e8', 'line-opacity': .65, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .5, 6, 1.4] } },
        { id: 'petits', type: 'circle', source: 'petits', minzoom: 2.5, paint: { 'circle-radius': 4, 'circle-color': '#10324a', 'circle-stroke-color': '#2fd6e8', 'circle-stroke-width': 1.5 } },
      ],
    },
  });
  map.touchZoomRotate.disableRotation();

  // Étiquettes HTML, sans chevauchement (évite de dépendre d'un serveur de polices).
  const etiquettes = geo.features.filter(f => pays[f.properties.id])
    .sort((a, b) => a.properties.z - b.properties.z)
    .map(f => {
      const el = document.createElement('div');
      el.className = 'etiquette';
      el.textContent = pays[f.properties.id].nom;
      return { p: f.properties, el, m: new maplibregl.Marker({ element: el, opacityWhenCovered: 0 }).setLngLat([f.properties.x, f.properties.y]) };
    });
  function placerEtiquettes() {
    const z = map.getZoom(), pris = [], c = map.getCenter();
    for (const e of etiquettes) {
      const pt = map.project([e.p.x, e.p.y]);
      const larg = e.el.textContent.length * 8;
      const boite = [pt.x - larg / 2, pt.y - 8, pt.x + larg / 2, pt.y + 8];
      const visible = e.p.z <= z + 1.3
        && new maplibregl.LngLat(c.lng, c.lat).distanceTo(new maplibregl.LngLat(e.p.x, e.p.y)) < 7.5e6
        && pt.x > 0 && pt.y > 0 && pt.x < innerWidth && pt.y < innerHeight
        && !pris.some(q => boite[0] < q[2] && boite[2] > q[0] && boite[1] < q[3] && boite[3] > q[1]);
      if (visible) { pris.push(boite); e.m.addTo(map); } else e.m.remove();
    }
  }
  map.on('load', placerEtiquettes);
  map.on('moveend', placerEtiquettes);

  let choisi = null;
  const reticule = $('#reticule');
  function suivreReticule() {
    if (!choisi) return;
    const p = pays[choisi.id], pt = map.project(choisi.lngLat ?? [p.lng, p.lat]);
    reticule.style.left = pt.x + 'px';
    reticule.style.top = pt.y + 'px';
  }
  map.on('move', suivreReticule);

  const fiche = $('#fiche');
  function fermer() {
    fiche.hidden = reticule.hidden = true;
    choisi = null;
    map.setFilter('choisi', ['==', ['get', 'id'], '-']);
  }
  function panneau(html) {
    fiche.innerHTML = `<button class="fermer" aria-label="Fermer">×</button>${html}`;
    fiche.hidden = false;
    fiche.scrollTop = 0;
    fiche.querySelector('.fermer').onclick = fermer;
  }
  function ouvrir(id, lngLat) {
    const p = pays[id], d = dyn.pays[id] ?? {};
    choisi = { id, lngLat };
    map.setFilter('choisi', ['==', ['get', 'id'], id]);
    const chef = x => x ? `${esc(x.nom)}${x.fonction ? `<br><small>${esc(x.fonction)}</small>` : ''}` : null;
    const nombre = (x, unite) => x ? `${nf.format(x.v)}${unite} <small>(${esc(x.an)})</small>` : null;
    const lignes = [
      ['Capitale', esc(p.capitale)], ['Régime', esc(p.regime ?? '')], ["Chef de l'État", chef(d.etat)],
      ['Chef du gouv.', chef(d.gouvernement)], ['Population', nombre(d.population, '')], ['PIB', nombre(d.pib, ' $')],
      ['Religions', esc(p.religions ?? '')], ['Religion officielle', esc(p.officielle || 'Aucune')],
    ].filter(([k]) => p.regime || k === 'Capitale');
    const groupes = Object.entries(alliances).filter(([, l]) => l.split(' ').includes(id)).map(([n]) => n);
    if (groupes.length) lignes.push(['Alliances', esc(groupes.join(', '))]);
    panneau(`<h2><img src="flags/${p.code}.svg" alt="Drapeau" onerror="this.remove()">${esc(p.nom)}</h2>
      <dl>${lignes.map(([k, v]) => `<dt>${k}</dt><dd>${v || '<small>non disponible</small>'}</dd>`).join('')}</dl>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <p class="source">Régime et religions : saisie indicative, à vérifier. Population et PIB : Banque mondiale. Dirigeants : Wikidata.${dyn.maj ? ' Mise à jour du ' + new Date(dyn.maj).toLocaleDateString('fr-FR') + '.' : ''}</p>`);
    reticule.hidden = false;
    suivreReticule();
  }
  function aller(id) {
    const p = pays[id];
    ouvrir(id);
    const zoom = p.superficie < 3000 ? 6 : p.superficie < 100000 ? 4.5 : p.superficie < 2e6 ? 3 : 2;
    map.easeTo({ center: [p.lng, p.lat], zoom, duration: mouvement ? 900 : 0, offset: [0, innerWidth < 700 ? -110 : 0] });
  }

  // Au doigt : on cherche autour du point touché ; si plusieurs pays, on demande.
  map.on('click', e => {
    const { x, y } = e.point, r = 12;
    const sous = map.queryRenderedFeatures(e.point, { layers: ['petits', 'terres'] });
    const autour = map.queryRenderedFeatures([[x - r, y - r], [x + r, y + r]], { layers: ['petits', 'terres'] });
    const ids = [...new Set([...sous, ...autour].map(f => f.properties.id))].filter(id => pays[id]);
    if (!ids.length) return fermer();
    if (ids.length === 1 || (map.getZoom() >= 5 && sous.length)) return ouvrir(pays[sous[0]?.properties.id] ? sous[0].properties.id : ids[0], e.lngLat);
    fermer();
    panneau(`<h2>Quel pays ?</h2>${ids.slice(0, 8).map(id => `<button class="choix" data-id="${id}">${esc(pays[id].nom)}</button>`).join('')}`);
    fiche.querySelectorAll('.choix').forEach(b => b.onclick = () => aller(b.dataset.id));
  });

  let actif = null;
  for (const nom of Object.keys(alliances)) {
    const b = document.createElement('button');
    b.textContent = nom;
    b.setAttribute('aria-pressed', false);
    b.onclick = () => {
      actif = actif === nom ? null : nom;
      $('#alliances').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.textContent === actif));
      map.setFilter('membres', ['in', ['get', 'id'], ['literal', actif ? alliances[actif].split(' ') : []]]);
    };
    $('#alliances').append(b);
  }

  const champ = $('#recherche'), liste = $('#resultats');
  const trouver = () => {
    const q = norm(champ.value.trim());
    return q ? Object.keys(pays).filter(id => norm(pays[id].nom).includes(q))
      .sort((a, b) => norm(pays[b].nom).startsWith(q) - norm(pays[a].nom).startsWith(q)).slice(0, 6) : [];
  };
  const choisirResultat = id => { liste.hidden = true; champ.value = ''; champ.blur(); aller(id); };
  champ.oninput = () => {
    const ids = trouver();
    liste.hidden = !ids.length;
    liste.innerHTML = ids.map(id => `<li><button data-id="${id}">${esc(pays[id].nom)}</button></li>`).join('');
    liste.querySelectorAll('button').forEach(b => b.onclick = () => choisirResultat(b.dataset.id));
  };
  champ.onkeydown = e => { const [id] = trouver(); if (e.key === 'Enter' && id) choisirResultat(id); };
})().catch(e => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;bottom:20px;left:20px">Chargement impossible. Rechargez la page.</p>');
});
