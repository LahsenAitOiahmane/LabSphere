# Capacitor mobile shell — LabSphere

This folder is an **independent npm project**. It wraps the existing React PWA
(`frontend/dist`) in a native Android/iOS shell, so every web module (equipment,
maintenance, calibration, stock, documents, alerts, audit, dashboard) is reused
without a second UI implementation.

It is deliberately outside `frontend/package.json`: the repository CI lockfile
and quality gates are unchanged.

## Prerequisites

- Node 22+ and npm 11 (same baseline as the frontend).
- Android Studio with SDK 35+, JDK 21 and `adb` for the Samsung phone.
- Optional for iOS: macOS + Xcode.

## Build the web bundle

```powershell
cd frontend
npm.cmd ci --ignore-scripts
npm.cmd run build
cd ..\mobile\capacitor
npm.cmd install
```

## Add the native platforms (once)

```powershell
npm.cmd run add:android
# macOS only:
npm.cmd run add:ios
```

`cap add android` creates `mobile/capacitor/android/`. Commit that generated
native project only after review; it is not created here because Node is not
installed on the current workstation.

## Sync and run

```powershell
npm.cmd run build:web
npm.cmd run sync
npm.cmd run open:android
```

Android Studio: select the connected Samsung device, **Run**. Or build the APK:

```powershell
cd android
.\gradlew assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

The debug APK is for local demonstration only. Do not distribute it or publish
it to a store without a signed release, privacy review and owner approval.

## Local networking

A phone cannot reach `localhost` of your PC. Use the PC's LAN address and keep
the firewall limited to the local network:

```text
Vite/PWA:      http://<PC-LAN-IP>:5173
Gateway:       http://<PC-LAN-IP>:8080
Keycloak:      http://<PC-LAN-IP>:8081
```

Keycloak must have a redirect URI for the shell origin. With the default
Capacitor Android scheme the WebView origin is `https://localhost`; add:

```text
Valid redirect URIs: https://localhost/*
Web origins:         https://localhost
```

If you switch to a custom scheme, use `com.labsphere.app://auth` consistently in
`capacitor.config.ts`, the deep-link intent filter and Keycloak. Never widen the
gateway CORS or Keycloak redirects to a public wildcard.

## Native capabilities (planned, not yet wired)

`@capacitor/camera` is installed for QR/equipment scanning, `@capacitor/preferences`
for non-secret UI state, `@capacitor/app` for deep links and `@capacitor/browser`
for the system OIDC browser. Tokens must stay in memory or a secure storage
plugin; never in `localStorage` of the native shell.

## Limitations

- The generated `android/`/`ios/` folders are intentionally absent until the
  command above is run on a machine with Node and the native SDKs.
- Keycloak client configuration is an operator action; see
  `docs/mobile/keycloak-acces-admin.md`.
- CI does not build mobile binaries.

## État local (2026-12-16)

Le shell Capacitor embarque désormais l'interface dans l'APK et parle à la
gateway/Keycloak locaux via `adb reverse` (ports 8080 et 8081). L'icône
Launcher LabSphere est appliquée en adaptatif Android et PNG toutes densités.
Voir `docs/mobile/installation-mobile.md` pour la procédure de build et les
limites de l'APK debug local (non autonome sans le PC et les tunnels USB).