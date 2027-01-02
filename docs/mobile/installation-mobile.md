# Installation mobile locale — LabSphere

Objectif : démontrer LabSphere sur un Samsung, **sans exposer** les services et
sans toucher Azure. Trois parcours sont décrits : PWA, APK Capacitor, Expo.

## Prérequis communs

- Docker Desktop (moteur Linux) démarré, puis pile locale LabSphere lancée.
- Le PC et le téléphone sur le même réseau local, ou le téléphone en USB.
- Java 21, Node 22+ et npm 11 pour builder le frontend.
- Keycloak local accessible et client `labsphere-frontend-dev` configuré (voir
  [keycloak-acces-admin.md](keycloak-acces-admin.md)).

Depuis la racine du dépôt :

```powershell
py -3 infra/local/dev.py doctor
py -3 infra/local/dev.py up
```

Puis, pour le frontend :

```powershell
cd frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --strictPort
```

Ouvrir `http://localhost:5173` sur le PC avant de tester le téléphone.

## Le point clé : `localhost` et le contexte sécurisé

Un service worker et l'installation PWA exigent **HTTPS ou `localhost`**. Une
adresse `http://192.168.x.x:5173` n'est pas un contexte sécurisé : Chrome
n'installera pas la PWA et n'enregistrera pas le service worker.

Solution recommandée sur Samsung, en USB avec le débogage USB activé :

```powershell
adb devices
adb reverse tcp:5173 tcp:5173
adb reverse tcp:8080 tcp:8080
adb reverse tcp:8081 tcp:8081
```

Le téléphone ouvre alors `http://localhost:5173`, exactement comme le PC. Les
redirects Keycloak existants (`http://localhost:5173/*`) restent valides et
aucun port n'est exposé au réseau.

> `adb reverse` disparaît à la déconnexion USB. Le relancer après rebranchement.

## 1. PWA (le plus rapide)

1. Sur le Samsung : Chrome → `http://localhost:5173`.
2. Se connecter avec un compte de démonstration.
3. Menu Chrome (⋮) → **Ajouter à l'écran d'accueil** / **Installer
   l'application**.
4. L'icône LabSphere apparaît ; la lancer en plein écran.
5. Couper le réseau du PC (ou arrêter Vite) : la coque déjà visitée doit
   afficher la page hors ligne, jamais des données authentifiées en cache.

Le manifest est `frontend/public/manifest.webmanifest`, le service worker
`frontend/public/sw.js`. Le cache ne contient que la coque publique.

## 2. APK Capacitor

```powershell
cd frontend
npm.cmd ci --ignore-scripts
npm.cmd run build

cd ..\mobile\capacitor
npm.cmd install
npm.cmd run add:android
npm.cmd run sync
npm.cmd run open:android
```

Dans Android Studio : brancher le Samsung, autoriser le débogage USB, choisir
l'appareil puis **Run**. Ou en ligne de commande :

```powershell
cd android
.\gradlew assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

Keycloak doit accepter l'origine WebView Capacitor :

```text
Valid redirect URIs : https://localhost/*
Web origins         : https://localhost
```

L'APK debug est réservé à la démonstration locale. Une release signée, une
politique de confidentialité et une revue de sécurité sont nécessaires avant
toute diffusion.

## 3. Expo / React Native

```powershell
cd mobile\react-native
npm.cmd install
npx.cmd expo start
```

- Installer **Expo Go** sur le Samsung, scanner le QR code.
- Ou émulateur Android : touche `a`.
- Variables utiles (PowerShell) :

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://10.0.2.2:8080/api/v1'
$env:EXPO_PUBLIC_OIDC_ISSUER = 'http://10.0.2.2:8081/realms/cac'
$env:EXPO_PUBLIC_OIDC_CLIENT_ID = 'labsphere-frontend-dev'
```

Sur un téléphone physique via Expo Go, `10.0.2.2` ne fonctionne pas : utiliser
l'IP LAN du PC et ajouter le redirect Expo Go
`exp://<IP-LAN>:8081/--/auth` au client Keycloak, **pour le développement
uniquement**.

Si `npx expo install` signale des versions incompatibles :

```powershell
npx.cmd expo install --fix
```

## Dépannage

| Symptôme | Cause probable | Action |
| --- | --- | --- |
| La PWA ne s'installe pas | HTTP sur IP LAN, pas `localhost` | Utiliser `adb reverse` ou HTTPS |
| Boucle de connexion | Redirect URI absent ou mauvais host | Vérifier `localhost`, pas `127.0.0.1` |
| CORS/401 dans Capacitor | Origine `https://localhost` non autorisée | Ajouter redirect/web origin dans Keycloak |
| API inaccessible sur téléphone | `localhost` pointerait vers le téléphone | `adb reverse` ou IP LAN + pare-feu local |
| Expo Go ne charge pas | Mauvaise IP/port ou SDK incompatible | Même réseau, `expo install --fix` |
| Service worker obsolète | Ancienne version en cache | DevTools → Application → Service workers → Unregister |

## Ce qu'il ne faut pas faire

- Ouvrir les ports PostgreSQL/RabbitMQ/Redis/Keycloak sur Internet.
- Mettre un wildcard `*` dans les redirects ou CORS.
- Coller un mot de passe ou un jeton dans un ticket, un journal ou un commit.
- Utiliser de vraies données du CAC avant validation de SCRUM-125.

## APK local embarque (mise a jour 2026-12-16)

L'APK Capacitor embarque l'interface React dans l'application (origine
`https://localhost`), sans dépendre du serveur Vite. Il utilise la même base
PostgreSQL via la gateway et Keycloak locaux, tunnels USB `adb reverse` inclus :

```powershell
adb reverse tcp:8080 tcp:8080
adb reverse tcp:8081 tcp:8081
adb install -r mobile\capacitor\android\app\build\outputs\apk\debug\app-debug.apk
```

Copie versionnée dans la branche : `mobile/LabSphere.apk`.
Copie prête à partager (démonstration locale uniquement) :
`%USERPROFILE%\Desktop\LabSphere-APK\LabSphere.apk` avec `LISEZ-MOI.txt`.

Build local (PowerShell, Java 21 + Node 24 dans le PATH) :

```powershell
cd frontend
$env:VITE_API_BASE_URL = 'http://localhost:8080'
npm.cmd run build
# Remplacer dist\auth-config.json par la config Keycloak locale (jamais commitée)
[IO.File]::WriteAllText((Join-Path (Get-Location) 'dist\auth-config.json'),
  '{"url":"http://localhost:8081","realm":"cac","clientId":"labsphere-frontend-dev"}')
cd ..\mobile\capacitor
npm.cmd install
npm.cmd run add:android   # une seule fois
npm.cmd run sync
cd android
.\gradlew.bat assembleDebug
```

Points spécifiques à cet APK de démonstration locale :

- `capacitor.config.ts` autorise le contenu mixte et le manifeste Android
  autorise le cleartext uniquement pour joindre la boucle locale via `adb reverse`.
- La gateway expose un CORS restreint à `https://localhost` et
  `capacitor://localhost` (`GatewayCorsConfiguration`).
- Keycloak : client `labsphere-frontend-dev` avec redirect
  `https://localhost/*`, web origin `https://localhost` et post-logout
  `http://localhost:5173/*##https://localhost/*` (le script
  `infra/local/equipment_demo.py` réapplique les deux origines à chaque
  démarrage, sinon la déconnexion APK renvoie `invalid_redirect_uri`).
- `auth.ts` force l'adaptateur Keycloak `default` (Capacitor expose un objet
  Cordova compatible qui détournait keycloak-js vers `http://localhost`).
- Icône Launcher : fiole blanche/liquide cyan sur fond `#087F73`, identique à
  la PWA, en icône adaptative Android (API 26+) et en PNG mdpi→xxxhdpi.
- L'APK debug est signé avec la clé de debug ; il fonctionne sur un téléphone
  relié au PC de démonstration (mêmes tunnels USB) **ou hors ligne** grâce au
  mode démonstration local décrit ci-dessous. Sans PC ni câble et sans mode
  hors ligne, il faut déployer la gateway, les services et Keycloak sur un
  serveur accessible puis reconstruire l'APK avec les URL publiques.

## Mode hors ligne de l'APK (démonstration, mock uniquement)

Depuis le rebuild du 2026-12-17, l'APK embarqué sait fonctionner sans serveur :

- Au démarrage, dans la coquille Capacitor uniquement, l'application sonde
  Keycloak (`GET /realms/cac/.well-known/openid-configuration`, délai 4 s).
  Si le serveur répond, le parcours en ligne reste **strictement identique**
  (Keycloak, gateway, données réelles).
- Si le serveur est injoignable, la page d'accueil propose **« Mode hors
  ligne »** : un formulaire de connexion de démonstration local. N'importe
  quel identifiant et mot de passe non vides sont acceptés par
  `sessionStorage` ; rien n'est envoyé, le mot de passe n'est pas conservé.
- La session hors ligne ouvre l'application avec des **données fictives** :
  tableau de bord et équipements (jeu d'exemples existant), documents,
  notifications, et mocks déterministes pour maintenance, étalonnages,
  non-conformités et stocks (`frontend/src/offlineMocks.ts`). Un bandeau
  « Mode hors ligne — données fictives » et le badge du compte signalent
  clairement le mode.
- Le mode hors ligne est **en lecture seule** : toute tentative d'écriture
  renvoie un message explicite demandant le serveur. Aucune synchronisation,
  aucun stockage de données réelles et aucune modification backend.
- La déconnexion hors ligne efface la session locale et revient à l'accueil.
  Dès que le serveur répond (événement `online` ou sonde toutes les 15 s),
  la session locale est effacée et l'application est rechargée vers le
  parcours en ligne normal (reconnexion Keycloak pour retrouver les données
  réelles).
- Dans un navigateur classique, rien ne change : la sonde et la connexion
  hors ligne sont réservées à la coquille native.

Fichiers concernés : `frontend/src/offline.ts`,
`frontend/src/offlineMocks.ts`, `frontend/src/useSession.ts`,
`frontend/src/gateway.ts`, `frontend/src/LandingPage.tsx`,
`frontend/src/App.tsx`, `frontend/src/UserMenu.tsx`,
`frontend/src/mobile.css`, traductions `frontend/src/i18n/ar-common.ts`.

## Essayer l'interface sans serveur (navigateur)

```powershell
cd frontend
npm.cmd run dev
```

Ouvrir `http://127.0.0.1:5173/?demo=true` : données fictives uniquement, sans
Keycloak ni gateway. Pour simuler un téléphone ou une tablette : `F12`, puis
`Ctrl + Maj + M`. Le barème des tailles est décrit dans
[`README.md`](README.md).
