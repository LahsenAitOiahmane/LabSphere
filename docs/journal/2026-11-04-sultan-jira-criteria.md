# SCRUM-75 / SCRUM-78 — alignement sur critères Jira

## Contexte

Sultan a transmis les descriptions complètes. Travail poursuivi sur sultan en
préservant les changements non commités de la contribution précédente.
Le premier appel git status a utilisé un chemin imbriqué erroné ; corrigé sans
effet sur le dépôt.

## Changements

- Contrats TypeScript de recherche/page et adaptateur de démonstration.
- URL : filtres, activation demo, page/taille ; historique et normalisation.
- Pagination, réinitialisation de page sur changement de filtre et état vide.
- Navigation : titre du document et focus du contenu après sélection.
- Tests de contrat candidat et composants ; périmètre JaCoCo non concerné,
  périmètre Vitest étendu au nouveau module.
- Documentation du contrat candidat (non validé par AA) et guide actualisé.
- Script optionnel de recette Chromium/axe, sans modification du package-lock
  de l’application ni ajout à la CI.

## Vérification exécutée

Sources formatées avec Prettier puis recopiées dans l’environnement Linux isolé
`/tmp/opencode/labsphere-sultan-validation/frontend`.
`npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` et
`npm run build` : réussis. 20 tests, cinq fichiers ; 100% lignes/fonctions et
99,06% branches sur le périmètre configuré, pas sur tout le produit.

Installation isolée de playwright et @axe-core/playwright dans
`/tmp/opencode/labsphere-browser-check`. Téléchargement Chromium terminé ; la
commande globale a dépassé le timeout lors du téléchargement headless-shell.
Le script utilise explicitement le binaire Chromium complet téléchargé.
Exécution : échec avant lancement navigateur, bibliothèque `libglib-2.0.so.0`
absente. **Aucune recette responsive/axe déclarée réussie, aucune capture produite.**

## Restant

Installer les dépendances système du navigateur dans un environnement adapté et
exécuter la recette ; revue visuelle manuelle. Valider le contrat avec AA, brancher
l’API/authentification et tester le parcours réel. Aucun ticket passé Done.
Aucun commit/push/déploiement ; aucun coût cloud. Retour arrière : retirer les
modifications de cette contribution après examen du diff, sans toucher aux données.
