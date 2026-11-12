# Authentication, session and navigation gating

Date 2026-11-12 (Africa/Casablanca).

## Purpose

This document records how the LabSphere frontend decides what an anonymous
visitor may see, how the Keycloak session is initialized and retried, and how the
authenticated shell and mobile drawer behave. It complements the visual and
screen documentation in [`ui-redesign.md`](ui-redesign.md).

The short rule is: **the public overview and the Health page stay public; the
navigation and every business workspace require an authenticated Keycloak
session.**

## Access model

| Surface                                                | Anonymous visitor                                            | Authenticated user    |
| ------------------------------------------------------ | ------------------------------------------------------------ | --------------------- |
| Overview `?module=overview`                            | Public, static product copy and local images                 | Same                  |
| Health `/health`                                       | Public service availability                                  | Same                  |
| Sidebar, mobile menu, command palette, palette trigger | Hidden                                                       | Visible               |
| Equipment register `?module=equipment`                 | Page shell visible; the register shows its own sign-in panel | Connected register    |
| Maintenance, Calibration, Stock                        | Page header visible; the workspace is replaced by `AuthGate` | Connected workspace   |
| Documents, Notifications                               | Entire page replaced by `AuthGate` (mock screens)            | Labelled mock screens |
| Sign-in action                                         | Top bar and mobile bar                                       | Hidden                |
| Sign-out action                                        | Hidden                                                       | Sidebar footer        |

The shell adds `app-shell-public` when the session is not authenticated. That
class removes the desktop sidebar column, so the public overview uses the full
width. The mobile bar shows a shield mark, the LabSphere brand and a
`Connexion` action.

## Session lifecycle

`frontend/src/useSession.ts` exposes four states:

| State           | Meaning                                           | UI consequence                                   |
| --------------- | ------------------------------------------------- | ------------------------------------------------ |
| `loading`       | Keycloak initialization is in progress            | Spinner / “Vérification…” and `aria-busy` panels |
| `anonymous`     | Keycloak is reachable but there is no session     | Public shell + `Connexion`                       |
| `authenticated` | A session exists                                  | Navigation, palette and module workspaces        |
| `error`         | Keycloak or the OIDC configuration is unavailable | Public shell + `Réessayer`                       |

`signIn()` calls `login()` with the current URL as `redirectUri`. `signOut()`
calls `logout()` with the same redirect. `retry()` increments an attempt counter
and re-runs `initializeIdentity()`.

### Retry semantics

`frontend/src/auth.ts` caches a successful adapter and a successful `init()`
promise, but it no longer caches a rejected one. If `getIdentity()` or
`client.init()` fails, the adapter, the Keycloak instance and the initialization
promise are cleared before the error is rethrown. A later `Réessayer` therefore
creates a fresh adapter instead of replaying the cached failure. This matters
when Keycloak is temporarily down or when the OIDC configuration endpoint is
briefly unavailable.

### Token handling

- The adapter keeps access and refresh tokens in memory, never in `localStorage`
  or `sessionStorage`.
- `accessToken()` refreshes the token 30 seconds before expiry.
- A failed refresh clears the token and surfaces
  `Session expirée. Reconnectez-vous.`
- Role checks in the UI are convenience only. The gateway and domain services
  remain authoritative.

## Keycloak configuration

### Local development

`auth.ts` uses these defaults when Vite runs on `localhost`, `127.0.0.1` or
`[::1]`:

| Setting            | Value                                      |
| ------------------ | ------------------------------------------ |
| Keycloak URL       | `VITE_OIDC_URL` or `http://localhost:8081` |
| Realm              | `cac`                                      |
| Client ID          | `labsphere-frontend-dev`                   |
| PKCE               | `S256`                                     |
| Response mode      | `query`                                    |
| `onLoad`           | `check-sso`                                |
| `checkLoginIframe` | `false`                                    |

Open the app at **`http://localhost:5173/`**. The development client registers
`http://localhost:5173/*`; using `http://127.0.0.1:5173/` produces
`400 invalid redirect_uri` at Keycloak.

### Deployed environments

Outside local development, the adapter fetches `/auth-config.json` with
`cache: 'no-store'` and `credentials: 'same-origin'`. The returned URL must be
HTTPS and public; `localhost`, `127.0.0.1`, embedded credentials, query strings
and fragments are rejected. The file is served by the deployment runtime, not
committed with secrets.

## Shell and drawer behavior

- The sidebar, mobile menu, palette trigger, palette and avatar are rendered only
  when `session.status === 'authenticated'`.
- The mobile drawer opens from the menu button below 860px.
- It closes from its X, the scrim, `Escape`, or a module selection.
- While open, body scrolling is locked.
- While closed, the drawer is `inert` and `aria-hidden="true"` so keyboard and
  screen-reader users cannot reach off-screen links.
- Focus moves to the X when the drawer opens and returns to the menu button when
  it closes.
- The sidebar footer exposes `Se déconnecter`, which calls `session.signOut()`.
- `Cmd/Ctrl+K` opens the command palette only for an authenticated session.

The drawer logic lives in `frontend/src/App.tsx`; the public-shell and sign-out
styles live in `frontend/src/design.css`.

## Module gates

`frontend/src/AuthGate.tsx` renders:

1. a polite loading panel while the session is loading;
2. a retryable `ProblemPanel` when the session cannot be established;
3. a Keycloak sign-in panel with the “Aucune donnée métier n’est affichée avant
   l’authentification” statement for anonymous visitors;
4. the module workspace with the role list once authenticated.

Maintenance, Calibration and Stock use `AuthGate` inside their page, so their
header and module description remain visible while the workspace is gated.
Documents and Notifications are wrapped at the `App.tsx` level, so the whole
page is gated. Their data remains a clearly labelled local mock until the
OpenAPI contracts exist.

## Local verification checklist

1. Start the local dependencies and Keycloak from `infra/compose/compose.yaml`.
2. Run `cd frontend && npm ci --ignore-scripts && npm run dev`.
3. Open `http://localhost:5173/`.
4. Anonymous checks:
   - no sidebar, menu button, palette trigger or module buttons;
   - `Connexion` is visible;
   - the overview and `/health` render without business data.
5. Sign in with an assigned development account. See
   [`development-accounts.md`](../development-accounts.md).
6. Authenticated checks:
   - the sidebar, module buttons, palette and avatar appear;
   - `Se déconnecter` is present in the sidebar footer.
7. Resize below 860px and open the drawer:
   - the X closes it;
   - the scrim closes it;
   - `Escape` closes it;
   - selecting a module closes it;
   - focus returns to the menu button.
8. Sign out and confirm that the public shell returns.

The gateway and Java domain services are **not** required for the shell/session
checks. They are required for Maintenance, Calibration, Stock and the connected
equipment register.

## Troubleshooting

| Symptom                                                 | Cause                                              | Action                                                                |
| ------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| `400 invalid redirect_uri`                              | App opened on `127.0.0.1` instead of `localhost`   | Open `http://localhost:5173/`                                         |
| Blank page, console shows `504 (Outdated Optimize Dep)` | Corrupted Vite dependency cache                    | Stop Vite, remove `frontend/node_modules/.vite`, restart, hard reload |
| `Connexion indisponible`                                | Keycloak is down or the OIDC config is unavailable | Check `http://localhost:8081`, then click `Réessayer`                 |
| Login works but modules show API errors                 | Gateway/domain services are not running            | Start the gateway and owning service; the shell itself is fine        |
| Menu stays hidden                                       | Session is `anonymous`, `loading` or `error`       | Check the Keycloak login and the `Réessayer` action                   |

## Verification evidence

On 2026-11-11/12, the shell was exercised in the in-app browser against the local
Keycloak.

![Public shell with the Connexion action and no navigation](../reports/frontend-auth/2026-11-12-public-shell.jpg)

![Mobile drawer open with the X close button](../reports/frontend-auth/2026-11-12-mobile-drawer-open.jpg)

- anonymous state: `app-shell-public`, no `primary-navigation`, no menu button,
  `Connexion` visible;
- authenticated state: sidebar and mobile menu visible;
- drawer open: `aria-expanded="true"`, scrim present, body overflow `hidden`,
  sidebar transform `translateX(0)`, focus on `Fermer le menu`;
- drawer close via X: `aria-expanded="false"`, scrim removed, body overflow
  restored, sidebar transform back off-screen, `inert`/`aria-hidden` restored,
  focus back on `Ouvrir la navigation`;
- sign-out: returned to the public shell.

The temporary local Keycloak user used for this check was deleted afterwards and
the session was logged out. No credentials are recorded here.

Automated validation at the time of writing:

```text
npm run typecheck      pass
npm run lint           pass (0 warnings)
npm run format:check   pass
npm test               21 files, 147 tests, pass
npm run build          pass (Vite 8.3.4)
```

Coverage: statements 90.95%, branches 86.14%, functions 90.47%, lines 91.56%
(threshold 80%).

This is a local browser and component/integration check, not a deployed
end-to-end or axe certification. A full journey against the deployed gateway and
domain services remains open.

## Related documents

- [UI redesign and module integration](ui-redesign.md)
- [Free component audit](component-library-audit.md)
- [Documents and Notifications mock scope](documents-notifications-mocks.md)
- [Development accounts and role matrix](../development-accounts.md)
- [Frontend redesign journal](../journal/2026-11-10-frontend-redesign-and-module-screens.md)
- [Authentication follow-up journal](../journal/2026-11-12-frontend-auth-gating-and-drawer.md)

## File map

| Path                               | Responsibility                                          |
| ---------------------------------- | ------------------------------------------------------- |
| `frontend/src/auth.ts`             | Keycloak adapter, PKCE init, retry reset, token access  |
| `frontend/src/useSession.ts`       | Session state machine, sign-in/out, retry               |
| `frontend/src/AuthGate.tsx`        | Loading, anonymous and error gates                      |
| `frontend/src/App.tsx`             | Public shell, authenticated navigation, drawer, palette |
| `frontend/src/design.css`          | Public shell layout, drawer, sign-out styles            |
| `frontend/src/App.test.tsx`        | Anonymous hiding, drawer close, sign-out tests          |
| `frontend/src/HealthPage.test.tsx` | Public Health route with an authenticated shell mock    |
| `frontend/src/auth.test.ts`        | Adapter retry and token-failure tests                   |
| `frontend/src/useSession.test.tsx` | Session state tests                                     |
| `frontend/src/AuthGate.test.tsx`   | Gate loading/anonymous/error tests                      |
