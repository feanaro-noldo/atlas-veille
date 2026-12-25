# Atlas Veille

Globe 3D pour apprendre à situer et connaître les pays, pensé pour le téléphone.

## État

- Fait : globe, frontières, fiches pays, recherche, filtres d'alliances.
- Fait : actualités par pays et alertes (`scripts/fetch-news.mjs`, sources dans `scripts/manual/sources.json`).
- À venir : fêtes nationales, majorités parlementaires, quiz.

## Mise en ligne

Dans **Settings → Pages**, choisir la source **GitHub Actions**. Le workflow publie `site/`
à chaque envoi sur `main` et actualise les données toutes les deux heures.
GitHub suspend ces exécutions programmées après 60 jours sans activité sur le dépôt.

## En local

    npm install
    npm run build      # frontières, fiches fixes, drapeaux
    npm run donnees    # population, PIB, dirigeants
    npm start          # http://localhost:8000

## Alertes

Seuls les titres et les liens sont repris. Le niveau dépend du thème repéré dans le titre et du nombre
de sources différentes sur le même pays en 48 h ; les alertes GDACS orange et rouges s'y ajoutent.

## Sources et conventions

- Frontières : Natural Earth (domaine public), point de vue français.
- Population, PIB : Banque mondiale. Dirigeants : Wikidata, corrigé par `scripts/manual/dirigeants.json`.
- Noms et capitales : world-countries (ODbL). Drapeaux : flag-icons (MIT). Carte : MapLibre GL JS (BSD).
- Régimes, religions et alliances : saisie manuelle indicative (`scripts/manual/`, `site/data/alliances.json`), à vérifier.
