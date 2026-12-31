# Atlas Veille

Globe 3D pour apprendre à situer et connaître les pays, pensé pour le téléphone.

## État

- Globe, fiches à deux onglets (Actus avec ses analyses « Pour comprendre », Pays), recherche, calques thématiques.
- Alertes sur le globe, fêtes nationales, Parlement et parti des dirigeants, consultation hors ligne.
- Non couvert : majorités parlementaires (pas de source fiable), fêtes à date mobile.

## Mise en ligne

Dans **Settings → Pages**, choisir la source **GitHub Actions**. Le workflow publie `site/`
à chaque envoi sur `main` et relit les actualités toutes les deux heures.
Dirigeants, population et PIB sont collectés une fois par semaine et gardés en cache.
GitHub suspend ces exécutions programmées après 60 jours sans activité sur le dépôt.

## En local

    npm install
    npm run build      # frontières, fiches fixes, drapeaux
    npm run donnees    # population, PIB, dirigeants
    npm start          # http://localhost:8000

## Alertes

Seuls les titres et les liens sont repris. La couleur dit la nature de l'événement, reconnue au titre :

- rouge : conflit, attentat, catastrophe naturelle ou industrielle, crise sanitaire ;
- jaune : incident militaire, crise diplomatique ou politique, mouvement social, cyberattaque, presse ;
- bleu : élection, loi, accord, économie ;
- vert : science, climat, culture.

La taille dit le nombre de médias sur 48 h (1 : point, 2 : repère, 3 et plus : repère pulsant). Dix morts
annoncés donnent un repère dès une source. Les alertes GDACS orange et rouges s'ajoutent. Les rappels
(anniversaires, histoire) ne déclenchent rien. Un pays n'est marqué « Conflit armé » que si deux
médias rapportent un combat le concernant, ou si sa guerre est suivie ; menaces, réactions et comparaisons sont
écartées. Les confettis signalent la fête nationale.

Les actualités restent 48 h même quand elles sortent des flux (10 au plus par pays et par thème, sans écarter un média).
Les analyses (Le Monde diplomatique, Le Grand Continent, Alternatives économiques, The Conversation, IRIS) sont rattachées par leur titre,
leurs rubriques ou leur résumé, conservées 120 jours (12 au plus par pays) et proposées à côté de l'actualité.

## Sources et conventions

- Frontières : Natural Earth (domaine public), point de vue français.
- Population, PIB : Banque mondiale. Dirigeants : liste de Wikipédia en anglais, corrigée par `scripts/manual/dirigeants.json` ; noms français, partis et Parlements : Wikidata.
- Noms et capitales : world-countries (ODbL). Drapeaux : flag-icons (MIT). Carte : MapLibre GL JS (BSD).
- Régimes, religions, fêtes nationales et alliances : saisie manuelle indicative (`scripts/manual/`, `site/data/alliances.json`), à vérifier.

## Hors radar et acteurs

L'onglet « Hors radar » réunit, par continent, tous les titres collectés qui ne figurent pas dans la une.
« Les acteurs » réunit les organisations citées (`site/data/acteurs.json`, saisie manuelle) et les
responsables des pays concernés. RFI et France 24 comptent pour un seul média.

## Fiabilité des fiches

Wikipédia fait référence pour le système et la forme de l'État, la religion officielle ou la laïcité, les courants
religieux (Pew Research 2020, à partir de 10 %) et leurs branches (tableaux par confession) et les fêtes nationales. `node scripts/fetch-references.mjs` refait le
relevé (`scripts/manual/references.json`). Une fête n'est affichée que si la saisie et la liste concordent ; un champ
non confirmé reste absent.

## Chiffres économiques et audit

La dette publique vient du FMI (recoupée avec Eurostat dans l'Union). L'inflation, affichée à partir de 10 %, et le
chômage viennent de la Banque mondiale et sont recoupés avec le FMI : un chiffre contredit n'est pas
affiché, un chiffre sans second relevé est marqué « non recoupé ».

Chaque lundi, `audit.yml` contrôle sans aucune IA la collecte des chiffres, les changements sur Wikipédia (à valider à la
main), les flux de presse et l'affichage. S'il trouve une anomalie, il ouvre ou complète la fiche « Audit hebdomadaire »
dans les *issues* du dépôt.

## Événements et mémoire

Pour les conflits, les catastrophes naturelles et la presse, les titres d'un même thème sur les mêmes pays forment un
dossier ; ailleurs, les titres qui parlent du même fait (même thème, mêmes pays, mots communs hors noms de pays) sont réunis en un
événement, classé par nombre de médias. Le regroupement est automatique : il peut séparer un même fait raconté
dans deux langues ou réunir deux faits proches. La une de « Actus » est rangée par thème ; les guerres au long cours (`site/data/dossiers.json`, saisie manuelle) y figurent avec les conflits armés.
Un événement marquant par pays et par jour est gardé 30 jours.
