# Atlas Veille

Globe 3D pour apprendre à situer et connaître les pays, pensé pour le téléphone.

## État

- Fait : globe, frontières, fiches pays, recherche, filtres d'alliances.
- À venir : actualités par pays, fêtes nationales, majorités parlementaires, quiz.

## Mise en ligne

Dans **Settings → Pages**, choisir la source **GitHub Actions**. Le workflow publie `site/`
à chaque envoi sur `main` et actualise les données chaque lundi.

## En local

    npm install
    npm run build      # frontières, fiches fixes, drapeaux
    npm run donnees    # population, PIB, dirigeants
    npm start          # http://localhost:8000

## Sources et conventions

- Frontières : Natural Earth (domaine public), point de vue français.
- Population, PIB : Banque mondiale. Dirigeants : Wikidata, corrigé par `scripts/manual/dirigeants.json`.
- Noms et capitales : world-countries (ODbL). Drapeaux : flag-icons (MIT). Carte : MapLibre GL JS (BSD).
- Régimes, religions et alliances : saisie manuelle indicative (`scripts/manual/`, `site/data/alliances.json`), à vérifier.
