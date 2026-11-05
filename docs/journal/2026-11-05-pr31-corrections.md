# 5 novembre 2026 — corrections de la PR #31

## Demande

Intégrer main dans sultan, préserver les correctifs sécurité/CI, supprimer le
fallback OIDC localhost du build déployé, restaurer les filtres/pagination via
l’URL, documenter les prérequis Azure et mettre à jour la même PR.

## Réalisation

- Fusion normale de main `9892d19` : résolution ciblée des trois conflits dans
  App.tsx, vite.config.ts et le contrat de recherche. Correctifs des images
  backend/frontend, scans OS et workflows de main conservés.
- Authentification : configuration publique runtime `/auth-config.json`, HTTPS
  obligatoire en production, sans fallback localhost. Configuration vide ou
  indisponible : erreur explicite. URL de retour OIDC conservant la recherche.
- Registre : lecture initiale de l’URL, formulaire contrôlé, état brouillon séparé,
  History API/popstate, taille de page, filtres inconnus visibles, pagination
  invalide normalisée. Les codes API restent distincts des libellés fictifs.
- Guide `docs/equipment-deployment.md` : migration V1, propriété du schéma,
  configtree/secret, paramètres gateway, issuer/JWK, edge/CSP/Keycloak, adoption
  du contrôleur installé et limitations du rollback.

## Vérifications effectuées

- Frontend : 41 tests réussis ; couverture du périmètre instrumenté 100 % lignes,
  96,30 % branches ; build TypeScript/Vite et lint réussis.
- Le bundle de production généré ne contient plus `localhost:8081`.
- Tests Python : 28 livraison, 64 build-config réussis.
- Maven `verify` complet sur Java 21 : 38 tests réussis, neuf modules SUCCESS,
  Spotless/Checkstyle/SpotBugs et seuils JaCoCo validés après intégration de main.
- Semgrep : 87 fichiers, 15 règles, zéro résultat bloquant.
- Vérification Prettier et `git diff --cached --check` réussies.
- Edge Windows : `EQUIPMENT_BROWSER_PASSED`, avec création réelle, persistance,
  lien partagé, rechargement, historique arrière/avant, droits technicien,
  modification et archivage sur PostgreSQL/Keycloak locaux.

## Coordination Azure

L’URL publique Keycloak n’est pas inventée. Le fichier runtime livré est `{}` ;
Lahsen doit fournir la configuration d’environnement et installer le routage
identité et le contrôleur approuvés. Aucune connexion Azure, configuration root,
migration distante ou validation de connexion publique n’est effectuée ici.
La CI GitHub doit valider le nouveau commit exact avant la revue/fusion.
