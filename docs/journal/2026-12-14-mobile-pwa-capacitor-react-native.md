# Application mobile LabSphere — PWA, Capacitor et React Native

Date : 2026-12-14 (Africa/Casablanca). Branche locale : `mobile-local`, créée
depuis `sultan` (`1f62fa7`). Aucun push, aucune fusion, aucun déploiement.

## Demande et décisions

- L'utilisateur (MAITO / `mohamed`) demande une application mobile pour tout le
  périmètre, avec documentation.
- Choix retenus : faire les trois canaux si possible, périmètre complet pour le
  web/PWA, travail strictement local.
- Aucun accès admin Keycloak distant : la console **locale** suffit, voir
  `docs/mobile/keycloak-acces-admin.md`. Azure n'est plus la cible.

## Commandes exécutées et résultats réels

| Commande | Résultat |
| --- | --- |
| `git clone https://github.com/LahsenAitOiahmane/LabSphere.git .` | OK |
| `git switch sultan` puis `git switch -c mobile-local` | OK, branche locale propre |
| `py -3 ...make_icons.py frontend\public\icons` | 4 PNG générés (192, 512, maskable, Apple 180) |
| Validation JSON (manifest + package/app.json) | `JSON_OK` |
| `git diff --check` | OK (aucune erreur d'espace) |
| `py -3 -B -m unittest discover -s build-config -p "test_*.py"` | **64 tests OK** |
| `py -3 -B -m unittest discover -s infra/local -p "test_*.py"` | **30 tests OK, 4 ignorés** |
| Node officiel 24.24.0 décompressé dans `C:\Users\PC\.tools\node-v24.24.0-win-x64` | `node --version` OK |
| JDK 21 dans `C:\Users\PC\.tools\jdk-21.0.13.1+2` (`JAVA_HOME`) | `java -version` OK |
| `npm.cmd ci --ignore-scripts` (frontend) | **277 paquets**, 12 vulnérabilités modérées |
| `npm.cmd run typecheck` / `lint` / `format:check` | **OK** |
| `npm.cmd test` (Vitest) | **39 fichiers, 256 tests OK** ; couverture 94,08 % instructions, 90,35 % branches, 92,88 % fonctions, 94,46 % lignes |
| `npm.cmd run build` | **OK** (`frontend/dist`) |
| `npm.cmd audit --audit-level=high` | **aucune vulnérabilité haute** ; 12 modérées (outillage ESLint/glob) |

Node et npm ont donc été installés localement (sans `winget`, qui échoue sur ce
poste), puis les gardes web ont toutes été exécutées et passent.

## Fichiers ajoutés ou modifiés

### PWA (`frontend/`)

- `public/manifest.webmanifest` : nom, icônes, `standalone`, raccourcis modules.
- `public/sw.js` : cache de coque uniquement ; **jamais** `/api/` ni les requêtes
  avec `Authorization`.
- `public/offline.html` : page hors ligne sans donnée métier.
- `public/icons/` : icônes générées localement, sans dépendance.
- `src/pwa.ts` + `src/pwa.test.ts` : enregistrement du service worker en
  production uniquement, testé par Vitest.
- `src/mobile.css` : safe-areas, mode standalone, cibles tactiles.
- `index.html` : manifest, Apple touch icon, viewport `viewport-fit=cover`.
- `src/main.tsx` : import de la coque mobile et `initPwa()`.
- `vite.config.ts` : `src/pwa.ts` ajouté au périmètre de couverture.

### Capacitor (`mobile/capacitor/`)

- `package.json` indépendant (aucun impact sur le lockfile frontend).
- `capacitor.config.ts` : `webDir` vers `frontend/dist`, schémas natifs sûrs,
  navigation limitée à loopback/LAN.
- `README.md` : build web, `cap add android`, APK, réseau local, redirects.

### React Native / Expo (`mobile/react-native/`)

- Projet Expo séparé : `App.tsx`, `src/auth.ts` (OIDC PKCE + `expo-secure-store`),
  `src/api.ts`, `src/catalog.ts`, `src/screens.tsx`.
- Connexion, liste des 8 modules, lectures réelles via `/api/v1`, états
  chargement/vide/erreur, rafraîchissement, déconnexion.
- Écritures et parité AR/RTL non implémentées : documentées comme travail futur,
  pas comme Done.

### Documentation

- `docs/mobile/README.md` : architecture des trois canaux, sécurité, validation.
- `docs/mobile/installation-mobile.md` : PWA, `adb reverse`, APK, Expo, dépannage.
- `docs/mobile/keycloak-acces-admin.md` : accès admin local, chemins des secrets,
  redirects à ajouter, ce qu'il ne faut pas faire.
- `docs/adr/0004-mobile-delivery.md` : décision **proposée**, hors périmètre CDC.
- `README.md` : entrée vers le guide mobile.

## Travaux Mohamed (SCRUM-140, 142, 143)

### SCRUM-143 — tests d'audit Equipment, Maintenance, Calibration, Stock

Quatre classes ajoutées sur le modèle de `DocumentAuditTest` :

- `backend/equipment-service/.../EquipmentAuditTest.java`
- `backend/maintenance-service/.../MaintenanceAuditTest.java`
- `backend/calibration-service/.../CalibrationAuditTest.java`
- `backend/stock-service/.../StockAuditTest.java`

Chacune couvre 5 cas : historique complet (CREATE puis transitions, `before`/`after`,
acteur, `service`, `entityType`), stabilité des pages par `snapshot` malgré de
nouvelles écritures, filtres acteur/action/entité/période, RBAC (seuls
`DIRECTEUR` et `QUALITE` lisent ; `TECHNICIEN`, `RESPONSABLE_POLE`,
`UTILISATEUR` → 403 ; anonyme → 401) et filtres invalides → 400.

Les tables `audit_entries` sont partagées par plusieurs types d'entités dont les
identifiants sont des séquences indépendantes (catalogues, plans, prestataires,
normes, non-conformités…). Les tests filtrent donc les entrées sur
`entityType` + `entityId` au lieu de supposer que `total` ne contient qu'une
seule entité. Aucun code de production n'a été modifié pour cela.

Résultats des modules lancés avec JDK 21 et PostgreSQL embarqué :

```powershell
.\mvnw.cmd -B -ntp -pl backend/maintenance-service,backend/calibration-service,backend/stock-service,backend/notification-service -am test
```

| Module | Tests exécutés | Résultat |
| --- | --- | --- |
| platform-security | 13 | OK |
| equipment-service | 20 (dont 5 audit) | OK |
| maintenance-service | 33 (dont 5 audit) | OK |
| calibration-service | 26 (dont 5 audit) | OK |
| stock-service | 20 (dont 5 audit) | OK |
| notification-service | 24 | OK |

La vérification complète du backend a ensuite été exécutée :

```powershell
$env:JAVA_HOME='C:\Users\PC\.tools\jdk-21.0.13.1+2'
.\mvnw.cmd -B -ntp clean verify
```

**BUILD SUCCESS**, 166 tests (0 échec, 0 erreur), 0 violation Checkstyle, et
« All coverage checks have been met. » pour chaque module (seuil JaCoCo
existant inchangé). Aucun test n'a été ignoré ou désactivé.

### SCRUM-142 — alertes de stock visibles dans l'écran Alertes

- `NotificationApiTest.stockThresholdAndExpiryEventsReachTheAlertsList` envoie
  quatre événements réels dans `AlertEventListener` (enveloppe validée,
  acquittement RabbitMQ vérifié) : `StockSousSeuil.v1` niveau `FAIBLE` puis
  `CRITIQUE`, `LotPeremption.SOON.v1` et `LotPeremption.EXPIRED.v1`. Ensuite
  `GET /api/v1/alerts` avec un `UTILISATEUR` d'un autre pôle retourne les quatre
  alertes `STOCK_FAIBLE` (ORANGE), `STOCK_CRITIQUE` (ROUGE),
  `PEREMPTION_PROCHE` (ORANGE), `PEREMPTION_DEPASSEE` (ROUGE), de portée
  laboratoire (`pole` nul) avec le message attendu ; un `RESPONSABLE_POLE` peut
  acquitter une alerte laboratoire.
- `frontend/src/NotificationsWorkspace.test.tsx` vérifie l'affichage des quatre
  libellés lisibles, du message en `lang="fr"` et de la portée
  « Laboratoire ». Test ciblé : 6/6 OK ; suite complète : 256/256 OK.

### SCRUM-140 — nettoyage notification-service

- `backend/notification-service/README.md` : le consommateur est désormais décrit
  tel qu'il existe (`AlertEventListener`, file `labsphere.notification.alerts.v1`
  en quorum liée aux exchanges `maintenance`/`calibration`/`stock` et à la DLQ,
  validation d'enveloppe, ack après commit, rejet sans requeue / DLQ après 5
  livraisons). La mention « tracked separately » est supprimée.
- `AlertIntake.java` : javadoc mise à jour vers `AlertEventListener`.
- `docs/frontend/documents-notifications-mocks.md` : bandeau « Superseded »
  ajouté pour ne plus laisser croire que les écrans sont des maquettes.

## Validation réelle du 2026-12-16 (canaux natifs)

Le SDK Android, le JDK 21 et Node 24 ont été installés localement sur le poste.
Le projet `mobile/capacitor/android/` a été généré, synchronisé et compilé :

```powershell
cd frontend
$env:VITE_API_BASE_URL = 'http://localhost:8080'
npm.cmd run build
# dist\auth-config.json pointe vers le Keycloak local (artefact local non commité)
cd ..\mobile\capacitor
npm.cmd install
npm.cmd run add:android
npm.cmd run sync
cd android
.\gradlew.bat assembleDebug
```

Résultats sur le Samsung `R3CX70KNGAP` (USB, `adb reverse` 8080/8081) :

- l'APK s'installe et se lance depuis l'icône LabSphere (fiole blanche/liquide
  cyan sur fond `#087F73`, identique à la PWA) ;
- l'interface embarquée s'affiche sans Vite ; le bouton « Se connecter » ouvre
  Keycloak local ; la connexion aboutit ; les modules Équipements et Stocks
  chargent les données PostgreSQL locales ;
- le menu mobile expose « Se déconnecter » et la déconnexion revient à
  l'accueil public ;
- l'icône Launcher a été remplacée dans `mipmap-*` (adaptatif API 26+ et PNG
  mdpi→xxxhdpi) ; l'APK debug reconstruit est copié dans
  `%USERPROFILE%\Desktop\LabSphere-APK\LabSphere.apk`.

Correctifs nécessaires pendant la mise au point :

- `auth.ts` force `adapter: 'default'` car Capacitor expose un objet Cordova
  qui faisait choisir l'adaptateur Cordova déprécié à `keycloak-js` et envoyait
  `http://localhost/` comme redirect URI (rejeté par Keycloak).
- `gateway.ts` accepte `VITE_API_BASE_URL` pour joindre la gateway locale depuis
  l'origine WebView `https://localhost`.
- La gateway expose un CORS restreint à `https://localhost` et
  `capacitor://localhost` (`GatewayCorsConfiguration` + test de préflight).
- `capacitor.config.ts` et le manifeste Android autorisent le cleartext/mixed
  content uniquement pour la démo locale via `adb reverse`.
- `infra/local/equipment_demo.py` (appelé par `role_demo.py`/`start-all.ps1`)
  réécrivait `post.logout.redirect.uris` avec seulement
  `http://localhost:5173/*`, ce qui provoquait `invalid_redirect_uri` à la
  déconnexion de l'APK (`https://localhost/health`). Le script et
  `infra/compose/keycloak/cac-realm.json` conservent désormais
  `http://localhost:5173/*##https://localhost/*` ; test ajouté dans
  `infra/local/test_equipment_demo.py` (30 tests locaux OK, 4 ignorés).

Validation finale du 2026-12-16 :

- `frontend` : `typecheck`, `lint`, `format:check` OK ; Vitest **39 fichiers /
  259 tests OK** (couverture 93,99 % instructions, 90,03 % branches, 92,78 %
  fonctions, 94,37 % lignes).
- Backend après arrêt des services locaux : `.\mvnw.cmd -B -ntp clean verify`
  **BUILD SUCCESS**, **167 tests** (13 + 16 + 20 + 33 + 26 + 20 + 15 + 24),
  0 échec, 0 erreur, 0 ignoré ; Checkstyle/Spotless/SpotBugs propres ;
  tous les seuils JaCoCo atteints. Les 3 SCRUM (140, 142, 143) sont donc
  validés avec les tests ajoutés et la documentation mise à jour.
- Limite : l'APK debug n'est pas autonome ; il exige le PC local (gateway +
  Keycloak + services) et les tunnels `adb reverse`, ou un déploiement serveur
  avec reconstruction des URL publiques.

## Mode hors ligne de l'APK (2026-12-17)

- Nouveau module `frontend/src/offline.ts` : détection de la coquille native,
  sonde Keycloak (`/.well-known/openid-configuration`, délai 4 s), session
  locale en `sessionStorage` (mot de passe jamais conservé), profil et rôles
  de démonstration. Réservé à la coquille Capacitor ; le navigateur garde le
  parcours OIDC existant.
- `frontend/src/offlineMocks.ts` : réponses fictives déterministes pour toutes
  les vues en ligne (interventions, plans, étalonnages, non-conformités,
  produits/lots/mouvements, documents, alertes, références). Toute écriture est
  refusée avec un message « consultation uniquement ». Aucun backend modifié,
  aucune synchronisation ni file d'attente.
- `gateway.ts` sert ces mocks quand la session hors ligne est active ;
  `useSession` propose la connexion locale quand le serveur est injoignable,
  efface la session à la déconnexion et recharge le parcours réel dès que le
  serveur répond (`online` + sonde toutes les 15 s).
- `LandingPage.tsx` affiche le formulaire « Mode hors ligne » ; `App.tsx`
  réutilise les écrans de démonstration existants et affiche un bandeau
  « Mode hors ligne — données fictives » ; `UserMenu.tsx` et la sidebar
  signalent le mode et permettent de le quitter.
- Validation frontend : 41 fichiers / **278 tests OK**, typecheck, lint et
  format OK ; couverture 93,8 % instructions / 89,67 % branches / 92,77 %
  fonctions / 94,35 % lignes (seuils 80 % conservés). Traductions arabes
  ajoutées pour tous les nouveaux textes.
- APK reconstruit avec le build web embarqué (`VITE_API_BASE_URL` local),
  copié dans `mobile/LabSphere.apk` et `Desktop\LabSphere-APK\LabSphere.apk`
  (9 535 859 octets).

## Sécurité et limites

- Aucun secret lu, affiché ou commité ; aucun service exposé sur Internet.
- La PWA ne met pas en cache les réponses authentifiées.
- Le mode hors ligne APK n'accepte aucun identifiant réel, ne stocke aucun mot
  de passe, n'affiche que des fixtures fictives et n'écrit jamais côté serveur.
- Les gardes CI existantes ne sont ni désactivées ni abaissées.
- Les comptes et données restent synthétiques ; SCRUM-125 non résolu.
- L'APK debug est signé avec la clé de débug et reste réservé à la démonstration
  locale ; pas de release signée ni de publication store.

## Rollback

Les modifications sont désormais suivies dans la branche `mohamed` (remplacée
par l'état `sultan` + travail courant). Pour revenir à l'état précédent, utiliser
l'historique Git de la branche ; les artefacts locaux ignorés
(`frontend/dist`, `mobile/capacitor/node_modules`, builds Android) ne sont pas
versionnés. Aucun backend de production, schéma, volume ou configuration
Keycloak n'a été modifié par cette tâche (hors commentaire/javadoc, README et
CORS local de la gateway).
