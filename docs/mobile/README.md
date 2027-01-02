# LabSphere mobile

Trois canaux mobile complémentaires, **tous en local**, sans push, sans service
exposé et sans modification du backend :

| Canal | Dossier | État | Usage |
| --- | --- | --- | --- |
| **PWA** (web installable) | `frontend/` | Implémenté | Installation immédiate depuis Chrome/Safari, cache de la coque applicative |
| **Capacitor** (APK/IPA) | `mobile/capacitor/` | Coquille + configuration prêtes ; plateformes natives à générer | Démonstration Android sur le Samsung, accès caméra/stockage sécurisé |
| **React Native / Expo** | `mobile/react-native/` | Companion natif lecture (connexion + tous les modules en liste) | Démonstration native Expo Go, base d'une vraie app mobile |

## Pourquoi trois canaux

- La PWA réutilise **tout** le frontend React existant (8 modules, FR/AR/RTL,
  Keycloak PKCE) sans nouvelle dépendance npm : elle est donc immédiatement
  démontrable et ne casse pas les gardes CI.
- Capacitor embarque le **même build web** dans une coque native : un seul code
  métier, un APK démontrable, sans réécrire les écrans.
- React Native est un **client natif séparé** pour les parcours mobiles essentiels.
  Il ne partage pas les composants CSS : parité fonctionnelle progressive, pas
  de fausse promesse de « tout est identique ».

Aucun de ces canaux n'est dans le cahier des charges initial : c'est une
extension à assumer devant l'encadrant et à tracer (SCRUM-154/150 ou un nouveau
ticket). L'ADR proposé est
[`docs/adr/0004-mobile-delivery.md`](../adr/0004-mobile-delivery.md).

## Architecture

```text
Samsung / émulateur
   ├── PWA (Chrome) ───────────────┐
   ├── APK Capacitor (WebView) ────┤
   └── Expo React Native ──────────┤
                                   ▼
                       Gateway http://<PC>:8080/api/v1
                                   │
                    Keycloak http://<PC>:8081/realms/cac
                                   │
             6 microservices + PostgreSQL/RabbitMQ/Redis locaux
```

- **Aucun nouveau service backend**, aucun changement de schéma, aucun accès
  Azure.
- Le téléphone ne peut pas utiliser `localhost` du PC : voir
  [installation mobile](installation-mobile.md). La solution recommandée est
  `adb reverse` (USB), qui garde `localhost` et donc un contexte sécurisé pour
  le service worker.
- L'authentification reste OIDC + PKCE, client public
  `labsphere-frontend-dev`, audience `labsphere-api`. Les rôles/pôles sont
  vérifiés côté gateway **et** côté service ; masquer un module dans l'app n'est
  jamais une autorisation.

## Sécurité

- La PWA ne cache **jamais** `/api/` ni les requêtes portant `Authorization`.
- Les jetons React Native vont dans `expo-secure-store`, pas dans un stockage
  clair.
- Pas de secret client dans un binaire mobile (PKCE public).
- Pas de wildcard CORS/redirect Keycloak, pas d'exposition Internet, pas de
  données réelles du CAC tant que SCRUM-125 n'est pas validé.
- Les identifiants Keycloak locaux restent privés : voir
  [accès admin Keycloak](keycloak-acces-admin.md).

## Validation

Les gardes web existantes restent la référence :

```powershell
cd frontend
npm.cmd ci --ignore-scripts
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run build
npm.cmd audit --audit-level=high
```

Le nouveau fichier `src/pwa.ts` est ajouté à la couverture Vitest avec
`src/pwa.test.ts`. Sur ce poste, Node 24.24.0 et npm ont été installés
localement (`C:\Users\PC\.tools\node-v24.24.0-win-x64`) et les gardes web ont
été exécutées le 2026-12-14 :

```text
npm.cmd ci --ignore-scripts                        277 paquets installés
npm.cmd run typecheck                              OK
npm.cmd run lint                                   OK
npm.cmd run format:check                           OK
npm.cmd test                                       39 fichiers, 256 tests OK
npm.cmd run build                                  OK (dist généré)
npm.cmd audit --audit-level=high                   0 vulnérabilité haute ; 12 modérées (outillage ESLint)
```

Couverture globale : 94,08 % des instructions, 90,35 % des branches, 92,88 %
des fonctions, 94,46 % des lignes — au-dessus des seuils existants.

Capacitor et Expo ont leurs propres commandes décrites dans leurs README ;
ils n'ont pas encore été lancés faute d'Android Studio/SDK sur ce poste.

## Limites connues

- `mobile/capacitor/android/` et `ios/` ne sont pas générés ici (pas de SDK
  natif sur ce poste). `mobile/capacitor/` contient la configuration prête.
- Le companion React Native est en lecture seule pour l'instant ; les actions
  d'écriture restent dans la PWA/le shell Capacitor.
- Aucun test sur appareil réel n'a encore été exécuté : à faire sur le Samsung
  et à consigner dans le journal.

## Mise à jour 2026-12-16 : APK construit et testé sur Samsung

- Projet Android généré dans `mobile/capacitor/android/`.
- APK debug construit : `mobile/capacitor/android/app/build/outputs/apk/debug/app-debug.apk`
  (copie pratique : `%USERPROFILE%\Desktop\LabSphere-APK\LabSphere.apk`).
- Interface embarquée dans l'APK, auth Keycloak via `adb reverse tcp:8081`
  et API via `adb reverse tcp:8080` ; CORS gateway restreint à l'origine native.
- Vérification sur le Samsung `R3CX70KNGAP` : l'application s'ouvre, affiche la
  page d'accueil embarquée, la connexion Keycloak aboutit, les modules
  Équipements/Stocks chargent les données de la base locale et la déconnexion
  est accessible depuis le menu mobile.
- Icône Launcher LabSphere (fiole blanche/liquide cyan sur fond `#087F73`)
  alignée sur l'icône PWA, en adaptatif Android et PNG toutes densités.
- `frontend` : typecheck, lint, format, 39 fichiers / 259 tests et couverture
  OK après les ajustements `auth.ts`/`gateway.ts`.
- Les limitations ci-dessous datent du 2026-12-14 et sont remplacées par cette
  mise à jour pour Android.
- Limite importante : l'APK seul n'est pas autonome ; il exige le PC local et
  `adb reverse` (ou un déploiement serveur + APK reconstruit avec URL publiques).

## Mise à jour 2026-12-17 : mode hors ligne de l'APK (mock)

- L'APK détecte l'absence de serveur dans la coquille Capacitor (sonde OIDC
  avec délai) et propose une connexion de démonstration locale.
- Une fois connecté hors ligne, l'utilisateur parcourt des données fictives
  (équipements, tableau de bord, documents, notifications, maintenance,
  étalonnages, stocks) sans aucune modification du backend.
- Le mode hors ligne est en lecture seule, sans synchronisation ; la
  déconnexion efface la session locale et le retour du serveur recharge
  automatiquement le parcours en ligne réel.
- En ligne (PC avec `adb reverse` ou serveur déployé), le comportement reste
  inchangé. Détails dans `docs/mobile/installation-mobile.md`.

## Mise à jour 2027-01-02 : interface à l'échelle de l'écran

L'interface entière (textes, boutons, espacements) suit la taille de l'écran :

| Écran | Mécanisme | Échelle |
| --- | --- | --- |
| Téléphones et tablettes (PWA, APK) | `frontend/src/screenScale.ts` (variable `--ui-zoom`) | 0,8 à 280 px ; 0,88 à 320 px ; 1 à 390 px ; 1,25 à 768 px ; 1,4 dès 1024 px (plus petit côté) |
| Ordinateurs | `frontend/src/scale.css` (`zoom`) | 0,92 de 1181 à 1439 px ; 1 jusqu'à 1799 px ; 1,1 puis 1,25 (2200 px) et 1,5 (3000 px) |
| React Native | `mobile/react-native/src/scale.ts` | Même barème que les téléphones et tablettes |

- Ne pas calculer l'échelle avec `screen` ou `outerWidth`, ni la mettre dans
  la balise viewport : Brave falsifie ces tailles et la page se met à trembler.
- En CSS, diviser les unités `vh`/`dvh`/`vw` par `var(--ui-zoom)` pour les
  éléments plein écran.
