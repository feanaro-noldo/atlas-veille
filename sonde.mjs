const q = encodeURIComponent('PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?c ?l WHERE { GRAPH <http://publications.europa.eu/resource/authority/country> { ?c skos:prefLabel ?l FILTER(lang(?l)="fr") } } LIMIT 400');
const U = {
  onu_chefs: 'https://www.un.org/dgacm/sites/www.un.org.dgacm/files/Documents_Protocol/hspmfmlist.pdf',
  onu_protocole: 'https://www.un.org/dgacm/en/content/protocol',
  onu_publications: 'https://www.un.org/dgacm/en/content/protocol/publications',
  onu_bluebook: 'https://bluebook.unmeetings.org/',
  diplo_japon: 'https://www.diplomatie.gouv.fr/fr/information-par-pays/japon/presentation-du-japon',
  diplo_tchad: 'https://www.diplomatie.gouv.fr/fr/information-par-pays/tchad/presentation-du-tchad',
  diplo_index: 'https://www.diplomatie.gouv.fr/fr/information-par-pays/',
  ipu_pays: 'https://api.data.ipu.org/v1/countries?page%5Bsize%5D=2',
  ipu_parlements: 'https://api.data.ipu.org/v1/parliaments?page%5Bsize%5D=2',
  ipu_chambres: 'https://api.data.ipu.org/v1/chambers?page%5Bsize%5D=1',
  ue_pays_fr: 'https://publications.europa.eu/webapi/rdf/sparql?format=application%2Fsparql-results%2Bjson&query=' + q,
  ue_annexe_a5: 'https://style-guide.europa.eu/fr/content/-/isg/topic?identifier=annex-a5-list-countries-territories-currencies',
  gisco: 'https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_60M_2024_4326.geojson',
  bm_superficie: 'https://api.worldbank.org/v2/country/all/indicator/AG.SRF.TOTL.K2?format=json&mrnev=1&per_page=3',
  otan: 'https://www.nato.int/cps/fr/natohq/topics_52044.htm',
  ue_membres: 'https://european-union.europa.eu/principles-countries-history/eu-countries_fr',
  ua_membres: 'https://au.int/fr/etats_membres/profils',
  viepublique: 'https://www.vie-publique.fr/',
  cs_onu: 'https://main.un.org/securitycouncil/fr',
};
const net = s => s.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
for (const [nom, url] of Object.entries(U)) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'atlas-veille/0.1' }, signal: AbortSignal.timeout(60000) });
    const b = Buffer.from(await r.arrayBuffer()), t = b.toString();
    console.log(`### ${nom} ${r.status} ${r.headers.get('content-type')} ${b.length} octets ${r.url}`);
    if (!r.ok) continue;
    if (nom.startsWith('diplo_') && nom !== 'diplo_index') { const n = net(t), i = n.search(/Données générales/i); console.log(n.slice(Math.max(0, i), i + 1800)); console.log('MAJ:', n.match(/(mis à jour|actualisation|dernière mise)[^.]{0,80}/gi)?.slice(0, 3)); }
    else if (nom === 'onu_chefs') console.log(r.headers.get('last-modified'));
    else if (nom.startsWith('ipu') || nom === 'ue_pays_fr' || nom === 'bm_superficie') console.log(t.slice(0, 1800));
    else if (nom === 'gisco') { const g = JSON.parse(t); console.log(g.features.length, JSON.stringify(g.features.slice(0, 2).map(f => f.properties)), ['EH','XK','PS','TW'].map(c => c + ':' + g.features.some(f => f.properties.CNTR_ID === c)).join(' ')); }
    else if (nom.startsWith('onu_p')) console.log([...t.matchAll(/href="([^"]+\.pdf)"/g)].map(m => m[1]).slice(0, 30).join('\n'));
    else console.log(net(t).slice(0, 300));
  } catch (e) { console.log(`### ${nom} ECHEC ${e.cause?.code ?? e.message}`); }
}
