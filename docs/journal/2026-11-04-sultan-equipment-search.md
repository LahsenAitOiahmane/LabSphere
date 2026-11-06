# SCRUM-75 / SCRUM-78 — contribution frontend préparatoire

Date locale Africa/Casablanca : 4 novembre 2026 (session commencée le 3).

## Demande et périmètre

Sultan confirme être responsable des deux tickets et demande une aide concrète
ainsi qu’un guide de bout en bout. Critères Jira détaillés non fournis.
Copie initiale propre sur main ; création de la branche locale sultan.

## Changements

- Navigation : URL persistante et synchronisation popstate.
- Recherche : démonstration explicitement activée, recherche nom/code insensible
  aux accents, filtres combinés pôle/type/état, état vide et réinitialisation.
- CSS responsive et zone de tableau défilante accessible au clavier.
- Tests de comportement et ajout du composant au périmètre de couverture.
- Guide `docs/SULTAN-SCRUM-75-78.md` pour validation et intégration backend.

## Commandes et résultats

- `git status --short --branch` : main propre.
- `git switch -c sultan` : branche créée, aucun commit/push.
- `npm ci --ignore-scripts` dans le dossier Windows via WSL : échec EIO sur
  suppression d’un binaire rolldown Windows. Installation locale non validée.
- Copie des sources frontend dans `/tmp/opencode/labsphere-sultan-validation`.
- `npm ci --ignore-scripts` dans cette copie Linux : réussi.
- Prettier sur les six fichiers modifiés/ajoutés du frontend : réussi.
- Sur les mêmes sources recopiées : typecheck, lint, format:check, tests et build
  réussis. 16 tests, quatre fichiers ; couverture 100% du périmètre configuré.
- `npm audit --audit-level=high` : code de sortie 0, 15 vulnérabilités modérées
  signalées dans les dépendances existantes ; aucun changement du lockfile.

## Limites et prochaines étapes

Pas de validation visuelle dans un navigateur ni de parcours API réel.
Pas de critère Jira détaillé ni de validation de contrat avec AA.
Pas de changement backend ou cloud ; aucun coût cloud engagé.
Le guide détaille les étapes restantes ; aucun ticket déclaré Done.
Pour annuler, retirer les ajouts de cette contribution après revue du diff en
préservant tout travail ultérieur ; aucun changement de données à restaurer.
