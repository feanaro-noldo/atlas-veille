import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lireSdmx, recouper, lireEurostat, dette } from '../scripts/eco-lib.mjs';
import { filsDeCrise, evenements, memoriser, racinesDesNoms, estMajeur } from '../scripts/evenements-lib.mjs';
import { THEMES, compterMedias, requalifier } from '../scripts/actus-lib.mjs';
import { recouperDirigeant, lireDiplomatie, memePersonne, lireElections, partiEncadre, vainqueur } from '../scripts/onu-lib.mjs';
import { lireTableau } from '../scripts/dirigeants-lib.mjs';
import { lieux, situer, lireFlux, dictionnaire, reperer, theme, estLeger, alertes, bilan, estRappel, rattacherAnalyse, cumuler } from '../scripts/actus-lib.mjs';
const lire = f => JSON.parse(fs.readFileSync(f));
const dico = dictionnaire(lire('scripts/noms.json'), lire('site/data/pays.json'), lire('scripts/manual/alias.json'));

test('rattachement des titres', () => {
  const cas = {
    'Washington menace Pékin': ['CHN', 'USA'],
    'Au Soudan du Sud, la famine menace': ['SSD'],
    'Niger: the junta speaks': ['NER'],
    'Nigeria floods kill dozens': ['NGA'],
    'Les Français aux urnes': ['FRA'],
    'El Gobierno de España responde a Rusia': ['ESP', 'RUS'],
    'New Mexico wildfire spreads': [],
    'Join us for the best recipes': [],
    'Frappes russes sur Kyiv': ['RUS', 'UKR'],
    'RD Congo : des inondations à Goma': ['COD'],
  };
  for (const [titre, attendu] of Object.entries(cas)) assert.deepEqual(reperer(titre, dico).sort(), attendu, titre);
});

test('lecture RSS et Atom', () => {
  const [a] = lireFlux('<rss><item><title><![CDATA[S&eacute;isme au Japon]]></title><link>https://x.test/a</link><pubDate>Fri, 25 Dec 2026 08:00:00 GMT</pubDate></item></rss>');
  assert.equal(a.titre, 'Séisme au Japon');
  const [b] = lireFlux('<feed><entry><title>T</title><link href="https://x.test/b"/><updated>2026-12-25T08:00:00Z</updated></entry></feed>');
  assert.equal(b.lien, 'https://x.test/b');
  assert.equal(lireFlux('<item><title>T</title><link>javascript:alert(1)</link></item>').length, 0);
});

test('couleur des thèmes', () => {
  const cas = { 'Séisme au Japon': 'rouge', 'Explosion dans une mine en Inde': 'rouge', 'Russia resumes strikes': 'rouge',
    'Grève générale en Argentine': 'jaune', 'Rail strike in Britain': 'jaune', 'La guerre commerciale reprend': 'jaune',
    'Ambassadeur convoqué': 'jaune', 'Demand for cash after cyber-attack warning': 'jaune',
    'Élection présidentielle au Chili': 'bleu', 'Le Parlement vote une loi sur le climat': 'bleu', 'Accord de libre-échange signé': 'bleu',
    'Prix Nobel de physique': 'vert', 'Le Paraguay frappé par des intempéries meurtrières': 'rouge' };
  assert.equal(theme('Le Paraguay frappé par des intempéries').nom, 'Catastrophe naturelle');
  for (const [t, c] of Object.entries(cas)) assert.equal(theme(t)?.couleur, c, t);
  assert.equal(theme('La France pendant la guerre froide'), undefined);
});

test('importance et priorité', () => {
  const art = (source, titre, pays = ['JPN']) => ({ source, titre, pays, theme: theme(titre) });
  assert.equal(bilan('Ebola : plus de 7 000 morts'), 7000);
  const a = alertes([art('a', 'Séisme'), art('b', 'Earthquake'), art('c', 'Terremoto'), art('a', 'Élections')]).JPN;
  assert.deepEqual([a.couleur, a.niveau, a.autres[0].couleur], ['rouge', 3, 'bleu']);
  assert.equal(alertes([art('a', 'Séisme'), art('a', 'Séisme encore')]).JPN.niveau, 1);
  assert.equal(alertes([art('a', 'Au moins 19 morts dans un attentat')]).JPN.niveau, 2);
  assert.equal(alertes([art('a', '56 morts', ['FRA', 'TCD'])]).FRA.niveau, 1);
  assert.deepEqual(alertes([art('a', 'La cuisine')]), {});
});

test('tableau des dirigeants', () => {
  const t = `{|class="wikitable sortable"
|-
!scope="row" |{{flag|France}}
|[[P|President]] – [[Emmanuel Macron]]
|[[PM|Prime Minister]] – [[A|Alpha]]
|-
!scope="row" |{{flag|Brazil}}
|colspan=2 {{success |[[P|President]] – [[Lula]]}}
|-
!rowspan=2 scope="row" |{{flag|Sudan}}
|[[PM|Prime Minister]] – [[Kamil Idris]]
|}`;
  const r = lireTableau(t, lire('scripts/noms.json'));
  assert.equal(r.FRA.gouvernement[0].nom, 'Alpha');
  assert.equal(r.BRA.gouvernement[0].nom, 'Lula');
  assert.equal(r.SDN.gouvernement[0].nom, 'Kamil Idris');
  assert.equal(r.BRA.gouvernement.length, 1);
});

test('rappels', () => {
  const le = new Date('2026-12-26');
  for (const t of ['Il y a 22 ans, le tsunami frappait l’Indonésie', 'Thailand marks tsunami anniversary', 'Hace 20 años: la guerra en Líbano',
    'Quand la France expulsait des réfugiés en pleine guerre froide', 'En 1994, le génocide au Rwanda'])
    assert.equal(estRappel(t, le), true, t);
  for (const t of ['Ucrania vive su año más sangriento desde 2022', 'Frappes russes sur Kyiv', 'Au moins 2000 morts après le séisme', 'Elections set for 2027'])
    assert.equal(estRappel(t, le), false, t);
  const titre = 'Anniversaire du séisme : 200 morts';
  assert.deepEqual(alertes([{ source: 'a', pays: ['JPN'], theme: theme(titre), titre }]), {});
});

test('analyses : rattachement et cumul', () => {
  assert.deepEqual(rattacherAnalyse({ titre: 'La puissance et le droit', rubriques: '', resume: 'Comment la Turquie redéfinit sa diplomatie.' }, dico), ['TUR']);
  assert.deepEqual(rattacherAnalyse({ titre: 'Le Japon réarme', rubriques: '', resume: 'Face à la Chine.' }, dico), ['JPN']);
  const a = (lien, date) => ({ lien, date, titre: 't', pays: ['FRA'] });
  const jour = 864e5;
  const r = cumuler([a('https://x.test/1', 200 * jour)], [a('https://x.test/1', 199 * jour), a('https://x.test/2', 150 * jour), a('https://x.test/3', 10 * jour), a('javascript:x', 199 * jour)], 201 * jour);
  assert.deepEqual(r.map(x => x.lien), ['https://x.test/1', 'https://x.test/2']);
});

test('plafond par pays et apostrophes', () => {
  const l = Array.from({ length: 30 }, (_, i) => ({ lien: `https://x.test/${i}`, date: 1000 - i, titre: 't', pays: ['USA'] }));
  l.push({ lien: 'https://x.test/fr', date: 1, titre: 't', pays: ['FRA'] });
  const r = cumuler(l, [], 2000);
  assert.equal(r.filter(a => a.pays[0] === 'USA').length, 12);
  assert.ok(r.some(a => a.pays[0] === 'FRA'));
  assert.equal(lireFlux('<item><title>L&amp;#039;Europe</title><link>https://x.test/a</link></item>')[0].titre, "L'Europe");
});

test('actualités : 48 h réelles, plafond sans perdre de média', () => {
  const h = 3600e3, a = (n, source, date) => ({ lien: `https://x.test/${n}`, source, date, titre: 't', pays: ['UKR'] });
  const flot = Array.from({ length: 15 }, (_, i) => a(i, 'Le Monde', 100 * h - i));
  const r = cumuler(flot, [a('bbc', 'BBC News', 60 * h), a('vieux', 'El País', 40 * h), { ...a(0, 'Le Monde', 90 * h) }], 100 * h,
    { jours: 2, plafond: 10 });
  assert.equal(r.filter(x => x.source === 'Le Monde').length, 10);
  assert.ok(r.some(x => x.source === 'BBC News'));
  assert.ok(!r.some(x => x.source === 'El País'));
  // Un titre revu garde sa première date.
  assert.equal(cumuler([a(1, 'Le Monde', 100 * h)], [a(1, 'Le Monde', 90 * h)], 100 * h, { jours: 2 })[0].date, 90 * h);
});

test('événements : regroupement entre langues et mémoire', () => {
  const t = Date.parse('2026-12-26T08:00Z');
  const a = (titre, source, pays, theme = 'Conflit armé') => ({ titre, source, pays, theme, date: t, lien: `https://x.test/${source}${titre.length}` });
  const l = evenements([
    a('Missile russe abattu en Finlande', 'Le Monde', ['FIN', 'RUS']),
    a('Finlandia derriba un misil ruso', 'El País', ['FIN', 'RUS']),
    a('Russian missile shot down over Finland', 'BBC News', ['FIN', 'RUS']),
    a('Frappes massives sur Kyiv', 'France 24', ['UKR', 'RUS']),
  ], THEMES);
  assert.equal(l.length, 2);
  assert.equal(l[0].medias, 3);
  assert.equal(l[0].titre, 'Missile russe abattu en Finlande');
  const h = memoriser({ '2026-10-01': { FRA: {} } }, l, t);
  assert.deepEqual(Object.keys(h), ['2026-12-26']);
  assert.equal(h['2026-12-26'].RUS.medias, 3);
});

test('événements : le nom du pays ne suffit pas à regrouper', () => {
  const t = Date.now(), noms = racinesDesNoms(['Ukraine', 'Russie', 'Russia']);
  const a = (titre, n) => ({ titre, source: 'BBC News', pays: ['UKR', 'RUS'], theme: 'Crise diplomatique', date: t, lien: `https://x.test/${n}` });
  assert.equal(evenements([a('Ukraine : la Russie frappe une gare', 1), a('Russie : un dépôt brûle après un tir de l’Ukraine', 2)], THEMES, noms).length, 2);
});

test('dossier de guerre réuni entre langues, titres légers écartés', () => {
  const t = Date.now();
  const a = (titre, source, pays) => ({ titre, source, pays, theme: 'Conflit armé', date: t, lien: `https://x.test/${source}` });
  const l = evenements([a('Guerre en Ukraine : la trêve n’a pas survécu', 'Le Monde', ['UKR', 'RUS']),
    a('Russia resumes strikes across Ukraine', 'BBC News', ['UKR', 'RUS']), a('El alcalde de Kiev denuncia misiles', 'El País', ['UKR']),
    a('Missile russe abattu en Finlande', 'France 24', ['FIN', 'RUS'])], THEMES);
  assert.equal(l.length, 2);
  assert.equal(l[0].medias, 3);
  assert.ok(estLeger('South African influencer found dead') && estLeger("Where's Santa? Trump answers"));
  assert.ok(!estLeger('Noël : trêve dans la guerre en Birmanie') && !estLeger('Le Bangladesh vote'));
});

test('RFI et France 24 : un seul média ; acteurs lisibles', () => {
  assert.equal(compterMedias([{ source: 'RFI' }, { source: 'France 24' }, { source: 'Le Monde' }]), 2);
  for (const [nom, mots, role] of JSON.parse(fs.readFileSync(new URL('../site/data/acteurs.json', import.meta.url)))) {
    assert.ok(nom && role);
    new RegExp(mots, 'u');
  }
});

test('fausses alertes écartées, faits manqués reconnus', () => {
  const nom = t => theme(t)?.nom;
  assert.equal(nom('Rwanda: des zones humides rénovées pour limiter les inondations à Kigali'), undefined);
  assert.equal(nom('Le Soudan en guerre lance une vaste campagne de vaccination contre la polio'), 'Science, climat et culture');
  assert.equal(nom('Arabia Saudí sufre la mayor sacudida económica en un lustro por Ormuz y los ataques hutíes'), 'Économie');
  assert.equal(nom('RDC: enquête sur des accusations de détentions arbitraires et de tortures'), 'Libertés et presse');
  assert.equal(nom('Burkina Faso: un influent pasteur enlevé à Ouagadougou'), 'Attentat et violences');
  assert.equal(nom('Côte d’Ivoire: les activités du PDCI-RDA provisoirement suspendues par la justice'), 'Crise politique');
  assert.equal(nom('Les inondations meurtrières à Kinshasa'), 'Catastrophe naturelle');
});

test('pas de notification pour une anecdote', () => {
  const a = titre => ({ titre, source: 'France 24', pays: ['COD'], theme: theme(titre), date: Date.now() });
  assert.deepEqual(alertes([a('RD Congo : un Père Noël redonne le sourire aux enfants de Goma malgré la guerre'), a('Un concert pour la paix malgré la guerre')]), {});
  assert.ok(alertes([a('RD Congo : une attaque fait 12 morts pendant un concert')]).COD);
});

test('la notification ne vise que le pays où le fait se produit', () => {
  // Liste réduite de pays : le contrôle en ligne tourne sans dépendances installées.
  const json = f => lire(new URL(f, import.meta.url));
  const monde = [['TCD', 'Chad', 'Tchad'], ['NER', 'Niger', 'Niger'], ['UKR', 'Ukraine', 'Ukraine'], ['THA', 'Thailand', 'Thaïlande'],
    ['IRN', 'Iran', 'Iran'], ['FRA', 'France', 'France', 'Français']].map(([cca3, en, fr, g]) =>
    ({ cca3, name: { common: en }, translations: { fra: { common: fr } }, demonyms: { fra: { m: g } } }));
  const dico = dictionnaire(monde, json('../site/data/pays.json'), json('../scripts/manual/alias.json'));
  const ou = t => lieux(t, dico).sort();
  assert.deepEqual(ou('Tchad : 56 militaires tués, Emmanuel Macron dénonce un nouvel acte de terrorisme'), ['TCD']);
  assert.deepEqual(ou('Boko Haram kills 56 Chad soldiers near Niger border'), ['TCD']);
  assert.deepEqual(ou('La France condamne l’attaque au Tchad'), ['TCD']);
  assert.deepEqual(ou('Frappes russes sur l’Ukraine : 12 morts'), ['UKR']);
  assert.deepEqual(ou('Un Français tué en Thaïlande'), ['THA']);
  assert.deepEqual(ou('Trump menace l’Iran de frappes'), ['IRN']);
  assert.deepEqual(ou('Macron annonce une réforme'), []);
  assert.deepEqual(situer('Macron annonce une réforme', dico), { pays: ['FRA'], lieux: [] });
  const a = { titre: 'x', source: 'Le Monde', pays: ['FRA'], lieux: [], theme: theme('une attaque'), date: 1 };
  assert.deepEqual(alertes([a]), {});
});

test('un navire de guerre ou une menace militaire ne valent pas un conflit armé', () => {
  assert.notEqual(theme('Le navire de guerre américain repéré au large de Cuba')?.nom, 'Conflit armé');
  assert.equal(theme('Trump évoque une action militaire à Cuba')?.nom, 'Crise diplomatique');
});

test('un chiffre contredit par le FMI est écarté', () => {
  const s = lireSdmx('<Series COUNTRY="FRA" INDICATOR="PCPIPCH"><Obs TIME_PERIOD="2025" OBS_VALUE="0.9"/><Obs TIME_PERIOD="2026" OBS_VALUE="2.4"/></Series>');
  assert.equal(s.PCPIPCH.FRA['2026'], 2.4);
  assert.deepEqual(recouper({ v: .94, an: '2025' }, s.PCPIPCH.FRA, 2026).donnee, { v: .94, an: '2025', recoupe: true, estimation: { v: 2.4, an: '2026' } });
  assert.equal(recouper({ v: 8, an: '2025' }, s.PCPIPCH.FRA, 2026).donnee, undefined);
  assert.equal(recouper({ v: 8, an: '2025' }, undefined, 2026).donnee.recoupe, false);
});

test('la dette de l’Union est contrôlée par Eurostat', () => {
  const u = lireEurostat({ dimension: { geo: { category: { index: { FR: 0, EL: 1 } } } }, value: { 0: 115.6, 1: 146 } });
  assert.deepEqual(u, { FRA: 115.6, GRC: 146 });
  assert.deepEqual(dette({ 2025: 116.4 }, u.FRA, 2025).donnee, { v: 115.6, an: '2025', recoupe: true });
  assert.equal(dette({ 2025: 180 }, u.GRC, 2025).donnee, undefined);
  assert.equal(dette({ 2025: 40 }, undefined, 2025).donnee.recoupe, false);
});

test('du mauvais temps sans victimes ne vaut pas une catastrophe', () => {
  assert.equal(theme('Neige, vent et inondations continuent de perturber le Noël des Américains'), undefined);
  assert.equal(theme('US storms leave thousands without power and travel disrupted on Christmas Day'), undefined);
  assert.equal(theme('US storms kill 12 and disrupt travel')?.nom, 'Catastrophe naturelle');
});

test('rouge réservé aux faits graves confirmés ou lourds', () => {
  const une = (titre, source) => ({ titre, source, pays: ['TCD'], lieux: ['TCD'], theme: theme(titre) });
  assert.equal(alertes([une('Tchad : un pasteur enlevé', 'RFI')]).TCD.couleur, 'jaune');
  assert.equal(alertes([une('Tchad : au moins 56 soldats tués', 'RFI')]).TCD.couleur, 'rouge');
  assert.equal(alertes([une('Tchad : attaque meurtrière', 'RFI'), une('Attack in Chad', 'BBC News')]).TCD.couleur, 'jaune');
  assert.equal(alertes([une('Tchad : attaque meurtrière', 'RFI'), une('Attack in Chad', 'BBC News'), une('Tchad : une attaque frappe le pays', 'Le Monde')]).TCD.couleur, 'rouge');
  assert.equal(theme('Cuba : un navire militaire américain a été aperçu au large de l’île').nom, 'Crise diplomatique');
});

test('fil d’une crise : pays, paire ou mot-clé, sur trente jours', () => {
  const C = lire('site/data/contextes.json'), maintenant = Date.parse('2026-12-27T00:00:00Z');
  const a = (titre, pays, jours = 1) => ({ titre, pays, source: 'RFI', lien: `https://x.test/${titre.length}-${jours}`, date: maintenant - jours * 864e5 });
  const f = filsDeCrise([a('Alger et Rabat se répondent', ['DZA', 'MAR']), a('Au Maroc, un séisme', ['MAR']),
    a('Le Polisario réagit', ['MAR']), a('Khartoum frappée par des drones', ['SDN'])], C,
    { soudan: [a('Titre trop ancien sur le Soudan', ['SDN'], 31), a('Il y a dix jours au Darfour', ['SDN'], 10)] }, maintenant);
  assert.deepEqual(f.maghreb.map(x => x.titre).sort(), ['Alger et Rabat se répondent', 'Le Polisario réagit']);
  assert.deepEqual(f.soudan.map(x => x.titre), ['Khartoum frappée par des drones', 'Il y a dix jours au Darfour']);
  assert.equal(f.ukraine, undefined);
  const g = filsDeCrise([a('Cuba : un navire militaire américain aperçu au large', ['CUB']),
    { ...a('Navire militaire américain repéré au large de Cuba', ['CUB'], 2), source: 'France 24' }], C, {}, maintenant, new Set());
  assert.equal(g.cuba.filter(x => !x.repris).length, 1);
});

test('dirigeants : ONU, puis France Diplomatie pour départager', () => {
  const onu = (noms, titre = 'Prime Minister of X') => ({ noms, titre });
  assert.equal(recouperDirigeant({ nom: 'Lee Jae-myung' }, onu(['Lee Jae Myung']), '').conf, 'ONU');
  assert.equal(recouperDirigeant({ nom: 'Brice Oligui Nguema' }, onu(['Raymond Ndong Sima']), 'Brice Clotaire Oligui Nguema').conf, 'France Diplomatie');
  const vucic = recouperDirigeant({ nom: 'Aleksandar Čupić', conf: 'ONU' }, onu(['Aleksandar Vučić']), 'M. Aleksandar Vučić');
  assert.deepEqual(vucic, { nom: 'Aleksandar Čupić', onu: 'Aleksandar Vučić', dit: true });
  assert.equal(recouperDirigeant({ nom: 'Min Aung Hlaing' }, onu(['Win Myint']), '').onu, 'Win Myint');
  for (const [a, b] of [['Allamaye Halina', 'Allah-Maye Halina'], ['Sam Matekane', 'Samuel Ntsokoane Matekane'], ['Bongbong Marcos', 'Ferdinand Romualdez Marcos Jr.'], ['Duro Macut', 'Đuro Macut']]) assert.ok(memePersonne(a, b), a);
  assert.ok(!memePersonne('Aleksandar Čupić', 'Aleksandar Vučić'));
  const d = lireDiplomatie('<h2>Données générales</h2><p>Chef de l’État : M. Yoweri Museveni</p><p>Premier ministre : Mme Robinah Nabbanja</p><h2>Données géographiques</h2>');
  assert.match(d.gouvernement, /Nabbanja/);
  assert.doesNotMatch(d.gouvernement, /Museveni/);
});

test('élections : la colonne présidentielle, sans les dates à venir', () => {
  const noms = [{ name: { common: 'France' }, cca3: 'FRA' }, { name: { common: 'Canada' }, cca3: 'CAN' }];
  const t = '{|\n|-\n|{{Flag|France}}\n|5\n|[[x|{{dts|30 Jun 2024}}]]\n|{{dts|Jun 2029}}\n|5\n|[[y|{{dts|10 Apr 2022}}]]\n|{{dts|18 Apr 2027}}\n|-\n|{{Flag|Canada}}\n|4\n|[[z|{{dts|28 Apr 2025}}]]\n|{{dts|Oct 2029}}\n| colspan=3 {{n/a}}\n|}';
  assert.deepEqual(lireElections(t, noms, new Date('2026-12-26')), { FRA: '2022-04-10' });
});

test('parti d’une biographie : le parti en cours, ou indépendant', () => {
  const boite = v => `{{Infobox officeholder\n| name = X\n| party = ${v}\n| spouse = Y\n}}`;
  assert.equal(partiEncadre(boite('[[Civic Coalition (Poland)|Civic Coalition]] (2025–present)<br />[[Civic Platform]] (2001–2025)')), 'Civic Coalition (Poland)');
  assert.equal(partiEncadre(boite('[[Independent politician|Independent]]')), 'Independent');
  assert.equal(partiEncadre(boite('{{plainlist|\n* [[A Party]] (1990–2000)\n* [[B Party]] (since 2001)\n}}')), 'B Party');
  assert.equal(partiEncadre('{{Infobox officeholder\n| name = X\n}}'), null);
});

test('vainqueur cité par l’article d’une élection', () => {
  const t = '{{Infobox election\n| before_election = [[Old One]]\n| after_election = {{nowrap|[[Adama Barrow|Barrow]]}}<ref>x</ref>\n| after_party = P\n}}';
  assert.deepEqual(vainqueur(t), ['Adama Barrow', 'Barrow']);
  assert.deepEqual(vainqueur('{{Infobox election\n| after_election = \n| after_party = P\n}}'), []);
});

test('fait majeur : trois médias, et un tournant, vingt morts ou une reprise générale', () => {
  const e = (o = {}) => ({ medias: 3, morts: 0, theme: 'Attentat et violences', ...o });
  assert.equal(estMajeur(e({ morts: 19 }), ['Attaque']), false);
  assert.equal(estMajeur(e({ morts: 20 }), ['Attaque']), true);
  assert.equal(estMajeur(e({ morts: 60, medias: 2 }), ['Attaque']), false);
  assert.equal(estMajeur(e({ morts: 7000, theme: 'Crise sanitaire' }), ['Ebola']), false);
  assert.equal(estMajeur(e(), ['Coup d’État au Mali', 'Au Mali, les militaires annoncent un coup d’Etat']), true);
  assert.equal(estMajeur(e(), ['Cessez-le-feu : l’ONU appelle à un accord', 'La trêve pourrait être annoncée ?']), false);
  assert.equal(estMajeur(e(), ['Israël et le Hezbollah annoncent un cessez-le-feu', 'Accord de cessez-le-feu entre Israël et le Hezbollah']), true);
  assert.equal(estMajeur(e({ medias: 5 }), ['Sommet']), true);
});

test('fait majeur : une frappe entre deux États hors des guerres suivies', () => {
  const e = (pays) => ({ medias: 3, morts: 0, theme: 'Conflit armé', pays });
  const titres = ['Cuba : les États-Unis bombardent le port de La Havane', 'Trump asegura que Estados Unidos ha atacado Cuba'];
  const guerres = [{ coeur: 'UKR', pays: ['UKR', 'RUS'] }];
  assert.equal(estMajeur(e(['CUB', 'USA']), titres, guerres), true);
  assert.equal(estMajeur(e(['UKR', 'RUS']), ['La Russie bombarde Kiev', 'La Russie lance des frappes sur Kiev'], guerres), false);
  assert.equal(estMajeur(e(['CUB', 'USA']), ['Des élus opposés à une offensive à Cuba', 'Les États-Unis pourraient lancer des frappes'], guerres), false);
  assert.equal(theme('Trump annonce avoir lancé une "frappe de précision" sur La Havane').nom, 'Conflit armé');
  assert.equal(theme('Trump asegura que Estados Unidos ha atacado Cuba').nom, 'Conflit armé');
});

test('classement : un combat confirmé, un bilan sans attentat, pas de faux amis', () => {
  const une = (titre, source, pays) => ({ titre, source, pays, lieux: pays, theme: theme(titre) });
  const l = requalifier([une('Cuba : les États-Unis bombardent La Havane', 'Le Monde', ['CUB', 'USA']),
    une('Frappes américaines sur Cuba', 'RFI', ['CUB', 'USA']), une('US strikes Cuba', 'BBC News', ['CUB', 'USA']),
    une('Frappes sur Cuba : la même recette qu’au Venezuela ?', 'France 24', ['VEN', 'CUB']),
    une('La présidente du Mexique s’oppose aux frappes', 'France 24', ['USA', 'MEX']),
    une('Cuba : tout comprendre à l’attaque américaine', 'Le Monde', ['CUB'])]);
  const a = alertes(l);
  assert.equal(a.CUB.theme, 'Conflit armé');
  assert.equal(a.VEN, undefined);
  assert.notEqual(a.MEX?.theme, 'Conflit armé');
  assert.equal(l.at(-1).theme.nom, 'Conflit armé');
  assert.equal(theme('En Turquie, la chute d’un autocar fait 23 morts').nom, 'Accident ou catastrophe industrielle');
  assert.equal(theme('Au moins 37 morts lors d’une vague de chaleur').nom, 'Catastrophe naturelle');
  assert.equal(theme('Finlande : Poutine évoque une erreur technique après l’incursion d’un missile russe').nom, 'Incident militaire');
  assert.equal(theme('22 interpellations pour traite de personnes'), undefined);
  assert.equal(theme('Le pape accepte la démission de l’archevêque de Rabat'), undefined);
  const e = { medias: 3, morts: 0, theme: 'Conflit armé', pays: ['UKR', 'RUS'] };
  assert.equal(estMajeur(e, ['La trêve du Nouvel An est entrée en vigueur', 'Début de la trêve entre Kiev et Moscou'], [{ coeur: 'UKR', pays: ['UKR', 'RUS'] }]), true);
});

