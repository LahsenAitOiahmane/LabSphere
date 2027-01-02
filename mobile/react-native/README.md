# LabSphere React Native (Expo) companion

Native companion for the core LabSphere mobile journeys. This is a **separate
npm project**; it does not change `frontend/package.json`, the lockfile or the
web CI gates.

## Scope

Implemented in this scaffold:

- Keycloak OIDC login with PKCE via `expo-auth-session` (system browser).
- Access token kept in `expo-secure-store`, never in plain AsyncStorage.
- Home screen listing all LabSphere modules.
- Live reads through the gateway `/api/v1` for equipment, interventions,
  calibrations, stock products, documents, alerts and the equipment audit.
- Loading, empty, error and retry states; pull-to-refresh; logout.

Not yet implemented (documented as next work, not claimed as done):

- Create/update/upload/acknowledge actions. The web/Capacitor shells already
  provide them; the native companion is read-first for the demonstration.
- Refresh-token rotation, offline write queue, push notifications.
- Dedicated dashboard charts and PDF viewer.
- AR/RTL parity: the web shell remains the bilingual reference.

## Configuration

Environment variables (Expo public, no secret):

```text
EXPO_PUBLIC_API_URL=http://<PC-LAN-IP>:8080/api/v1
EXPO_PUBLIC_OIDC_ISSUER=http://<PC-LAN-IP>:8081/realms/cac
EXPO_PUBLIC_OIDC_CLIENT_ID=labsphere-frontend-dev
```

`10.0.2.2` is the Android emulator alias for the host. A physical Samsung phone
must use the PC LAN IP, and Keycloak must allow the Expo redirect scheme:

```text
Valid redirect URIs: com.labsphere.app://auth
Web origins:         (leave empty; native requests are not browser CORS)
```

For Expo Go the redirect is usually `exp://<LAN-IP>:8081/--/auth`; add that URI
only for local development. Never use a public wildcard.

## Run

```powershell
cd mobile\react-native
npm.cmd install
npx.cmd expo start
```

Scan the QR code with Expo Go on the Samsung phone, or press `a` for an Android
emulator. If the installed Expo SDK versions differ, run
`npx expo install --fix` rather than ignoring the compatibility warning.

## Security notes

- No client secret in a mobile binary; the public PKCE client is the correct
  model.
- The gateway still validates issuer/audience/roles and each service enforces
  pole/resource authorization. Hiding a module in the app is not authorization.
- Do not log tokens, password or document bytes.
- This app reads synthetic development data only until CAC identities and
  production policy are approved (SCRUM-125).

## Validation

```powershell
npm.cmd run typecheck
```

There is no automated native test suite yet; a real device smoke test must be
recorded in the task journal. The web Vitest/E2E suites remain the reference for
business behavior.
