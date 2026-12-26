import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lireTableau } from '../scripts/dirigeants-lib.mjs';
import { lireFlux, dictionnaire, reperer, theme, alertes, bilan, estRappel } from '../scripts/actus-lib.mjs';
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

test('thèmes et bilans', () => {
  assert.equal(theme('Demand for cash jumps after cyber-attack warning').nom, 'Cyber');
  assert.equal(theme('Al-Jazira n’a plus le droit de travailler après une attaque').nom, 'Presse et libertés');
  assert.equal(theme('Why talk of US military action against Cuba is growing').nom, 'Conflit');
  const t = 'At least 19 people killed in suicide bombing';
  assert.equal(alertes([{ source: 'a', pays: ['PAK'], theme: theme(t), titre: t }]).PAK.niveau, 2);
});

test('niveaux d’alerte', () => {
  assert.equal(bilan('Ebola : plus de 7 000 morts'), 7000);
  assert.equal(theme('La France pendant la guerre froide'), undefined);
  assert.deepEqual(alertes([{ source: 'a', pays: ['FRA', 'TCD'], theme: theme('56 morts'), titre: '56 morts' }]).FRA.niveau, 1);
  assert.equal(theme('Huit morts après des inondations').nom, 'Catastrophe');
  const art = (source, titre) => ({ source, pays: ['JPN'], theme: theme(titre) });
  assert.equal(alertes([art('a', 'Séisme'), art('b', 'Earthquake'), art('c', 'Terremoto')]).JPN.niveau, 3);
  assert.equal(alertes([art('a', 'Séisme'), art('a', 'Séisme encore')]).JPN.niveau, 1);
  assert.deepEqual(alertes([art('a', 'La cuisine'), art('b', 'Food'), art('c', 'Cocina')]), {});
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
