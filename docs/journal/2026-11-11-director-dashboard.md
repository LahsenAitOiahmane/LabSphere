# Tableau de bord Directeur — SCRUM-95

Date : 2026-11-11 (Africa/Casablanca). Branche : `sultan`. Auteur : Sultan, avec
un agent de code. **Rien n'a été poussé ni déployé** au moment de cette note.

## Objectif

Premier incrément frontend de SCRUM-95 : un écran « Tableau de bord » pour les
profils Directeur/Qualité avec KPI tricolores (équipements, étalonnages, stocks,
coûts) et graphiques, sans nouvelle dépendance.

## Ce qui a été fait

- `git merge origin/main` dans `sultan` (la branche avait 4 commits de retard :
  PR #52, #53, #54, #56). Fusion sans conflit, historique conservé.
- Nouveau module `dashboard` (`?module=dashboard`) dans la navigation, la palette
  de commandes et la vue d'ensemble.
- `frontend/src/dashboardData.ts` : jeu de démonstration figé et sélecteurs purs
  (KPI, activité mensuelle, état du parc, conformité, priorités, règles de feux).
- `frontend/src/charts.tsx` : graphiques SVG/HTML maison (courbe avec infobulle
  souris + clavier, barres horizontales, barre segmentée). Recharts n'a **pas**
  été ajouté : le ticket demandait de choisir avant d'implémenter, et le
  lockfile est géré avec npm 11.21 alors que le poste local a npm 10.9.
- `frontend/src/DashboardPage.tsx` et `frontend/src/dashboard.css` : filtres
  période (3/6/12 mois) et pôle, 4 KPI avec feu + icône + texte, 4 graphiques
  avec vue « Tableau » accessible, liste « À traiter en priorité » reliée aux
  modules.
- Correctif : le bouton « Fermer la navigation » de la barre latérale
  s'affichait aussi sur ordinateur (`.icon-button` écrasait `.sidebar-close`).

## Limites honnêtes

- **Les chiffres sont fictifs.** Aucune API d'agrégation n'existe sur la
  gateway ; l'écran affiche un bandeau « maquette » comme Documents et Alertes.
  Il ne faut pas passer SCRUM-95 à Done sur cette base : il manque le contrat de
  reporting, la garde par rôle (Directeur/Qualité) et la mesure « < 3 s ».
- L'écran n'est pas derrière `AuthGate` (comme les autres maquettes) ; à
  brancher en même temps que l'API réelle.
- Pas d'export PDF/Excel, pas de thème sombre.
- Couleurs des séries : paire catégorielle bleu/orange validée (daltonisme et
  contraste ≥ 3:1 sur fond blanc) ; les couleurs d'état restent réservées aux
  feux et sont toujours accompagnées d'une icône et d'un libellé.

## Validation (poste Windows, Node 22.12, npm 10.9)

| Commande               | Résultat                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `npm run typecheck`    | OK                                                              |
| `npm run lint`         | OK                                                              |
| `npm run format:check` | OK                                                              |
| `npm test`             | 24 fichiers, 164 tests OK ; couverture 91,3 % / 86,5 % branches |
| `npm run build`        | OK (avertissement de taille de bundle déjà existant)            |

Contrôle visuel par captures Edge à 1440, 900 et 390 px : aucun débordement
horizontal. Non vérifié : lecteur d'écran réel, Keycloak/gateway locaux (Docker
non démarré), CI GitHub (rien n'est poussé).

## Retour arrière

Les changements sont limités au frontend et à ce journal. Supprimer le module :
retirer l'entrée `dashboard` de `i18n/fr.ts`, la route dans `App.tsx` et les
fichiers `Dashboard*`, `charts*`, `dashboardData*`, `dashboard.css`.

## Suite proposée

1. Définir avec le backend un contrat `/api/v1/dashboard` (ou agrégats par
   service) et remplacer `dashboardData.ts` par un adaptateur.
2. Garde par rôle et états chargement/erreur/403.
3. Export PDF/Excel, thème sombre, découpage du bundle.
