# Intégration de la branche mohamed dans main

Date : 2027-01-02 (Africa/Casablanca). Demandé par Lahsen : fusionner le
travail de Mohamed dans `main`, puis mettre à jour les quatre branches
personnelles (`lahsen`, `mohamed`, `anas`, `sultan`) depuis le nouveau
`main`, en résolvant conflits et échecs CI.

## État de départ vérifié

- PR #73 (correctifs de sécurité des dépendances) fusionnée par Lahsen ;
  `main` = `b66bddae`, CI de `main` verte (run 53296708111).
- `mohamed` = `fdb712f`, en avance de 125 commits / en retard de 2 sur
  `main` (historique squash gonflé) ; 137 fichiers diffèrent de `main`.
- Travail réel non présent dans `main` : PWA (manifest, service worker,
  hors-ligne, icônes), application Android Capacitor (`mobile/capacitor/`
  + `mobile/LabSphere.apk` commité), alternative React Native
  (`mobile/react-native/`), mode démo hors-ligne (`offlineMocks`),
  redirection native Keycloak + CORS gateway, tests d'audit backend,
  mise à l'échelle de l'interface selon l'écran, et ses propres correctifs
  CI dépendances/glibc qui recouvrent ceux de la PR #73.

## Fusion de main dans mohamed et résolution des conflits

Conflits dans 7 fichiers, résolus en gardant le correctif de sécurité le
plus récent/fort (PR #73) ET les fonctionnalités de Mohamed, sans jamais
rétrograder une dépendance patchée :

- `pom.xml` : Spring Boot 4.1.4 (PR #73) plutôt que 4.1.3 ; pins Jackson
  3.1.10 / 2.21.10 conservés ; pin Tomcat 11.0.29 retiré (Boot 4.1.4
  gère Tomcat 11.0.30).
- `frontend/package.json` + `package-lock.json` : vite 8.3.8,
  vitest/@vitest/coverage-v8 4.1.12 (PR #73) plutôt que 8.3.7/4.1.11 ;
  le reste des dépendances était identique.
- `backend/Dockerfile` et `infra/delivery/backend.Dockerfile` : digest
  temurin de la PR #73 (build 2026-12-16) et union des listes
  `apt --only-upgrade` (glibc `libc6`/`libc-bin`/`locales` de Mohamed +
  `curl`/`libcurl4`/`openssl`/`dpkg`/`wget`/`tar`/`ca-certificates` de la
  PR #73), avec union des gardes `dpkg` fail-closed correspondantes.
- `infra/delivery/test_runtime_base.py` : union des versions minimales
  assertées (glibc + curl/dpkg/wget/tar) ; les 3 tests passent.
- `README.md` : union des lignes du tableau (guide mobile + démo de
  Mohamed, communication des microservices de `main`).

Les autres fichiers de `main` (un conteneur par microservice, docs,
scripts `infra/local`) sont arrivés sans conflit.

## Validation

CI GitHub sur la tête de PR fait foi (pas de tests backend locaux : les
ports localhost aléatoires spamment les cartes d'approbation). Résultats
consignés dans la PR d'intégration `mohamed` → `main`.
