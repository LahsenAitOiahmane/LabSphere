# 4 novembre 2026 — parcours équipements connecté

## Demande et livraison

L’utilisateur a explicitement choisi « Parcours complet avec interface » :
connexion Keycloak, gateway, recherche, création, édition et archivage dans React,
avec explication et démonstration pour l’équipe avant push sur `sultan`.

- Adaptateur `keycloak-js` 26.2.5, code d’autorisation avec PKCE S256, jetons en
  mémoire et renouvellement avant les requêtes ; aucune ouverture du password
  grant du client navigateur.
- Registre réel par défaut ; anciens exemples accessibles avec `?demo=true`.
- Recherche paginée, catalogues, fiche complète, ETag/If-Match, clé de création
  conservée pour les retries inchangés, commandes adaptées aux rôles.
- Gateway limitée aux routes équipements/référentiels, en-têtes explicitement
  relayés, limites de taille, délais de connexion/lecture, redirects refusés.
- Script local pour mettre à jour le realm existant, attributs administrateur
  uniquement et deux comptes synthétiques ; aucune rotation silencieuse de secret.
- Guide `docs/equipment-demo.md` : architecture simple, lancement Windows/WSL,
  démonstration et texte de présentation pour la Pull Request.

## Résultats vérifiés

- Dépendances Docker Desktop : quatre services healthy, vérification PostgreSQL,
  Redis, RabbitMQ et Keycloak réussie depuis Windows.
- Préparation de démo exécutée deux fois avec succès, mots de passe conservés.
- Service équipements démarré contre PostgreSQL Docker : health UP et migration
  réelle appliquée. Le JAR métier provient du build déjà validé (15 tests).
- Build ciblé gateway/sécurité : SUCCESS à 17:32:24 UTC, 5 tests gateway et
  13 tests sécurité, Spotless/Checkstyle/SpotBugs/seuil JaCoCo validés.
- Frontend : 33 tests réussis ; couverture instrumentée 100 % lignes,
  95,95 % branches ; lint, format et build TypeScript/Vite réussis.
- Tests Python : 26 pour le bootstrap local et la préparation de démo, 21 livraison.
- Semgrep offline : `SAST_PASS`, 85 fichiers, 15 règles, zéro résultat bloquant.
  Index Git temporaire dans `/tmp/opencode` utilisé pour inclure les nouveaux
  fichiers sans modifier l’index réel du développeur.
- Test navigateur **Edge Windows** : `EQUIPMENT_BROWSER_PASSED`, vraie connexion
  Keycloak, catalogues, création, persistance après reload, technicien CHIM en
  lecture seule/prix masqué, modification et archivage. Le test conserve une
  fiche synthétique archivée pour inspection. Aucun jeton/mot de passe imprimé.
- `git diff --check` réussi.

## Problèmes rencontrés et corrigés

Le client HTTP de test suivait une redirection ; la gateway refuse désormais les
redirects amont avec 502. SpotBugs demandait de protéger un constructeur validant
sa configuration : classe proxy rendue finale. Une reconstruction du JAR pendant
son exécution sur le disque Windows a échoué : arrêt de cette instance puis
rebuild réussi. Le guide demande d’arrêter Java avant reconstruction.

Vite avait un cache de dépendances périmé après ajout de Keycloak : redémarrage
avec `--force`. Chromium Linux ne démarre pas dans cet environnement (bibliothèques
système absentes) ; le test reproductible a été exécuté via Edge Windows.

## Limites

Pas de commit, push ou déploiement. Les scans Trivy, Gitleaks et le contrôle de
couverture différentielle restent à exécuter dans la CI ; son résultat n’est pas
anticipé. L’outbox ne publie pas encore sur RabbitMQ ; QR/imports/fiche de vie
interservices et audit chaîné restent hors de ce registre. MFA Direction/Qualité
reste à configurer avant production. La configuration des URL OIDC et de l’edge
pour Azure doit être revue séparément ; la preuve ici concerne localhost.
