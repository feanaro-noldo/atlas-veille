// Audit hebdomadaire, sans aucun appel à une IA. Écrit rapport.md et, s'il y a des anomalies, anomalies.md.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const [proprietaire, depot] = (process.env.GITHUB_REPOSITORY ?? 'feanaro-noldo/atlas-veille').split('/');
const SITE = process.env.SITE ?? `https://${proprietaire.toLowerCase()}.github.io/${depot}/`;
const lire = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const pays = lire('site/data/pays.json');
const nom = id => pays[id]?.nom ?? id;
const anomalies = [], infos = [];
const section = (liste, titre, lignes) => lignes.length && liste.push(`### ${titre}\n${lignes.map(l => `- ${l}`).join('\n')}`);
// Les contextes sont rédigés à la main : au-delà de deux mois, ils sont à relire.
section(anomalies, 'Contextes à relire (plus de 2 mois)', lire('site/data/contextes.json')
  .filter(c => Date.now() - new Date(c.maj) > 60 * 864e5).map(c => `${c.titre} (état au ${c.maj})`));
// Les fêtes et capitales de France Diplomatie sont relevées à la main.
const diplo = lire('scripts/manual/diplomatie.json');
if (Date.now() - new Date(diplo.releve) > 180 * 864e5) section(anomalies, 'Fiches France Diplomatie à relever', [`Dernier relevé le ${diplo.releve} : node scripts/fetch-diplomatie.mjs.`]);
// Le SIPRI publie ses chiffres chaque mois de juin.
const nucleaire = lire('site/data/nucleaire.json');
if (Date.now() > Date.UTC(+nucleaire.date.slice(0, 4) + 1, 6, 1)) section(anomalies, 'Arme nucléaire', [`Les ogives datent de janvier ${nucleaire.date.slice(0, 4)} : un nouvel annuaire du SIPRI est paru.`]);
const lancer = script => execFileSync('node', [script], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });

// 1. Sources des chiffres et recoupement FMI.
try {
  lancer('scripts/fetch-data.mjs');
} catch (e) {
  section(anomalies, 'Collecte des chiffres en échec', String(e.stderr || e.message).trim().split('\n').slice(0, 8));
}
try {
  const dyn = lire('site/data/dynamique.json');
  section(infos, 'Chiffres écartés (les deux sources se contredisent)',
    (dyn.ecarts ?? []).map(e => `${nom(e.id)}, ${e.cle} ${e.an} : ${(e.banque ?? e.eurostat).toFixed(1)} % (${e.cle === 'dette' ? 'Eurostat' : 'Banque mondiale'}) contre ${e.fmi.toFixed(1)} % (FMI)`));
  // Pour information : ces écarts sont montrés sur les fiches, ils ne font pas échouer l'audit.
  section(infos, 'Dirigeants : la liste de l’ONU donne un autre nom', Object.entries(dyn.pays).flatMap(([id, f]) =>
    [['etat', 'chef de l’État'], ['gouvernement', 'gouvernement']].filter(([r]) => f[r]?.onu).map(([r, titre]) => `${nom(id)}, ${titre} : ${f[r].nom} (affiché) / ${f[r].onu} (ONU)`)));
} catch { section(anomalies, 'Chiffres', ['Aucune donnée lue.']); }

// 2. Wikipédia a-t-il changé depuis le dernier relevé validé ?
try {
  const avant = lire('scripts/manual/references.json').pays;
  lancer('scripts/fetch-references.mjs');
  const apres = lire('scripts/manual/references.json').pays;
  const resume = r => ({
    'religion officielle': r?.officielle ?? '', laïcité: r?.laique ? 'oui' : '', 'forme de l’État': `${r?.forme ?? ''}${r?.federal ? ' fédérale' : ''}`,
    'courants religieux': (r?.religions ?? []).map(x => x.nom).join(', '), 'fête nationale': (r?.fetes ?? []).map(f => f.date).sort().join(', '),
  });
  const changes = [];
  for (const id of new Set([...Object.keys(avant), ...Object.keys(apres)])) {
    const a = resume(avant[id]), b = resume(apres[id]);
    for (const k of Object.keys(a)) if (a[k] !== b[k] && pays[id]?.onu) changes.push(`${nom(id)}, ${k} : « ${a[k] || 'rien'} » devient « ${b[k] || 'rien'} »`);
  }
  section(anomalies, 'Changements sur Wikipédia à valider (rien n’est modifié sur le site)', changes.sort().slice(0, 40));
} catch (e) { section(anomalies, 'Lecture de Wikipédia en échec', [String(e.stderr || e.message).trim().split('\n').find(l => /HTTP|Error/.test(l)) ?? 'erreur inconnue']); }

// 3. Actualités publiées : fraîcheur et flux.
try {
  const r = await fetch(`${SITE}data/actus.json?t=${Date.now()}`, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const actus = await r.json();
  const heures = Math.round((Date.now() - actus.maj) / 36e5);
  if (heures > 12) section(anomalies, 'Actualités anciennes', [`Dernière collecte il y a ${heures} heures.`]);
  section(anomalies, 'Sources de presse en panne', actus.sources.filter(s => s.erreur || !s.lus).map(s => `${s.nom} : ${s.erreur || 'flux vide'}`));
  section(infos, 'Titres qui notifient plusieurs pays (à contrôler à l’œil)',
    actus.articles.filter(a => a.theme && a.pays.length > 1).slice(0, 15).map(a => `${a.pays.map(nom).join(', ')} : ${a.titre}`));
} catch (e) { section(anomalies, 'Site injoignable', [e.message]); }

// 4. Affichage sur un écran de téléphone : erreurs et répétitions dans les fiches.
let b;
try {
  const { chromium } = await import('playwright');
  b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' })).newPage();
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  await p.goto(SITE);
  await p.waitForTimeout(8000);
  const res = await p.evaluate(ids => {
    const n = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const doublons = [];
    let vues = 0;
    for (const id of ids) {
      history.pushState(null, '', `#${id}`);
      dispatchEvent(new PopStateEvent('popstate'));
      if (document.querySelector('#fiche').hidden) continue;
      vues++;
      for (const onglet of document.querySelectorAll('#onglets button')) {
        onglet.click();
        const corps = document.querySelector('#corps');
        const liens = [...corps.querySelectorAll('.articles a')].map(a => n(a.textContent));
        if (liens.some((x, i) => liens.indexOf(x) !== i)) doublons.push(`${id} : article répété`);
        for (const d of corps.querySelectorAll(':scope > dl > dd')) {
          const mots = d.innerText.split('\n').map(x => n(x).replace(/^religion officielle : /, '').replace(/( \(| · |,).*$/, ''));
          if (mots.some((x, i) => x && mots.indexOf(x) !== i)) doublons.push(`${id} : mot répété (${d.previousElementSibling.textContent})`);
        }
      }
    }
    return { vues, doublons: [...new Set(doublons)] };
  }, Object.keys(pays));
  if (res.vues < 190) section(anomalies, 'Fiches', [`Seulement ${res.vues} fiches ouvertes.`]);
  section(anomalies, 'Erreurs d’affichage', [...new Set(erreurs)].slice(0, 10));
  section(anomalies, 'Répétitions dans les fiches', res.doublons.slice(0, 20));
} catch (e) { section(anomalies, 'Contrôle de l’affichage impossible', [e.message.split('\n')[0]]); }
// Un navigateur resté ouvert empêcherait le script de se terminer.
finally { await b?.close(); }

// 5. Cases vides, pour suivi.
const onu = Object.values(pays).filter(p => p.onu);
section(infos, `Cases vides (sur ${onu.length} États)`, [['fête nationale', 'fete'], ['religion (statut)', 'statut'], ['forme de l’État', 'forme']]
  .map(([titre, k]) => `${titre} : ${onu.filter(p => !p[k]).length}`));

const corps = anomalies.join('\n\n');
fs.writeFileSync('rapport.md', `${corps || 'Aucune anomalie.'}\n\n## Pour information\n\n${infos.join('\n\n')}\n`);
if (corps) fs.writeFileSync('anomalies.md', `${corps}\n`);
console.log(fs.readFileSync('rapport.md', 'utf8'));
process.exit(0);
