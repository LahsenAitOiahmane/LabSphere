# Frontend redesign and module integration

Date 2026-11-10 (Africa/Casablanca).

## Scope

This increment upgrades the existing LabSphere SPA without replacing its stack:

- an editorial overview inspired by the pacing and typography of Anime.js and
  GSAP showcase sites;
- a denser, more legible application shell with a mobile drawer and a command
  palette;
- connected Maintenance, Calibration/Quality and Stock workspaces built on the
  OpenAPI contracts already merged on `main`;
- clearly labelled Documents and Notifications mocks until their contracts exist;
- the existing Health page and the existing equipment register remain available.

The work stays inside the current React 19 + TypeScript + Vite application. No
React Router, Tailwind, shadcn/ui, TanStack Query, React Hook Form or chart
library was added. Navigation continues to use the existing `?module=` URL model
and the authenticated `/api/v1` gateway.

## Visual direction

The public overview is the only editorial screen. It uses a dark teal hero,
oversized Satoshi display type, a laboratory photograph, a slow orbit, a marquee
and a bento section. The operational screens stay calm and evidence-led: white
surfaces, teal actions, dense tables, restrained borders and no decorative
scroll sequence.

The design intentionally borrows **patterns**, not copied source:

- oversized split-line hero and staged entrance from Anime.js/GSAP showcases;
- spotlight cards and bento composition from Aceternity/Componentry;
- command palette, tabs and drawer behaviour from Kokonut/Cult UI/Skiper;
- magnetic buttons and scroll reveals reimplemented with GSAP;
- an editorial marquee and smooth scroll used only on the overview.

## Design tokens

| Token           | Value     | Use                             |
| --------------- | --------- | ------------------------------- |
| `--ink`         | `#102326` | primary text                    |
| `--ink-soft`    | `#1D3A3D` | secondary headings              |
| `--muted`       | `#627874` | secondary text                  |
| `--canvas`      | `#F2F6F5` | application background          |
| `--surface`     | `#FFFFFF` | panels and tables               |
| `--line`        | `#DCE6E3` | structure                       |
| `--teal`        | `#087F73` | primary action, focus, selected |
| `--teal-bright` | `#3FE0C5` | overview accent                 |
| `--lime`        | `#D9FF7A` | hero accent, high-emphasis CTA  |
| `--green`       | `#167446` | compliant/available             |
| `--amber`       | `#B56A00` | due soon/warning                |
| `--red`         | `#B4232D` | blocked/expired/danger          |
| `--blue`        | `#2357A5` | informational links             |

Radii are 8/12/18px; shadows are reserved for overlays and the hero panel. All
layout uses logical properties (`padding-inline`, `inset-inline-start`,
`margin-inline`) so a future Arabic RTL mode does not require a second stylesheet.

## Typography

- **Satoshi** (Fontshare, free for commercial use) for display headings only.
- **IBM Plex Sans** remains the body, table, form and control font.
- **IBM Plex Mono / system monospace** for codes, hashes and trace IDs.

This is a deliberate extension of the existing IBM Plex identity: the product
still reads as a laboratory tool, while the overview gains a distinct editorial
voice. Operational headings inherit the same display family but at restrained
sizes.

## Shell and navigation

- 268px sticky sidebar on desktop; slide-in drawer with scrim below 860px.
- The sidebar, mobile menu, command palette and search triggers stay hidden until
  Keycloak reports an authenticated session. Anonymous visitors see the public
  overview, the Health page and a sign-in action instead. A sign-out action in
  the sidebar footer returns to the public shell.
- The mobile drawer closes with its X, the scrim, Escape or a module selection.
  It locks body scrolling while open and uses `inert`/`aria-hidden` when closed
  so keyboard and screen-reader users cannot reach off-screen links. Focus moves
  to the X on open and returns to the menu button on close.
- Top bar with breadcrumb, search trigger, environment label and avatar.
- `Cmd/Ctrl+K` opens the command palette; Escape closes it and focus returns to
  the trigger.
- Module buttons use `aria-current="page"`; the Health page remains a normal
  document link.
- Brand and mobile brand navigate to the overview.
- The skip link targets `#content`; module changes move focus to the main region.
- The current module remains in the URL (`?module=...`), so reload/share works.
- The equipment demo remains opt-in via `?demo=true`; the interface never
  substitutes demo data when a real API call fails.

The session state machine, Keycloak configuration, retry behavior, sign-out and
drawer accessibility details are documented in
[`authentication-and-session.md`](authentication-and-session.md).

## Motion stack

| Primitive             | Library                        | Where                | Reduced motion                        |
| --------------------- | ------------------------------ | -------------------- | ------------------------------------- |
| `AnimatedNumber`      | Anime.js 4.5                   | overview metrics     | final value rendered immediately      |
| Hero orbit and sparks | Anime.js 4.5                   | overview hero        | skipped                               |
| `Reveal`              | GSAP + ScrollTrigger           | overview sections    | skipped                               |
| Hero entrance         | GSAP                           | overview             | skipped                               |
| `Magnetic`            | GSAP `quickTo`                 | primary overview CTA | skipped                               |
| `SpotlightCard`       | pointer events + CSS variables | overview bento       | static gradient                       |
| `useSmoothScroll`     | Lenis                          | overview only        | skipped                               |
| Module transition     | Motion                         | module content       | duration still short; no layout shift |

Operational tables, drawers and forms keep native scrolling. `prefers-reduced-
motion: reduce` also disables the marquee, skeleton shimmer, pulse dot, drawer
animation and smooth anchor scrolling in CSS.

## Screen inventory

| Screen                | Entry                  | Data source                                                       | Main workflows                                                                   | States covered                                     |
| --------------------- | ---------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------- |
| Overview              | `?module=overview`     | static product copy, local images                                 | open register, explore modules, open maintenance                                 | responsive hero, reduced motion                    |
| Equipment register    | `?module=equipment`    | `/api/v1/equipments`, references                                  | search, filter, create, edit, archive, detail history                            | loading, empty, error, 403, retry, demo            |
| Maintenance           | `?module=maintenance`  | `/api/v1/interventions`, `/maintenance-plans`                     | declare, assign, start, resolve, validate, reject, cancel; plans list            | loading, empty, error, 403, 409/ETag, retry        |
| Calibration & Quality | `?module=calibration`  | `/api/v1/calibrations`, `/calibration-plans`, `/non-conformities` | record measures, submit, decide, verify signature, open/analyse NC, CAPA actions | loading, empty, error, 403, 409, validation, retry |
| Stock                 | `?module=stock`        | `/api/v1/stock-products`, `/stock-lots`, movements                | receive, consume (FEFO), adjust, lots, ledger, expiring lots                     | loading, empty, error, 403, idempotency, retry     |
| Documents             | `?module=document`     | local mocks                                                       | search/filter mock documents                                                     | mock banner, empty filter                          |
| Notifications         | `?module=notification` | local mocks                                                       | filter by severity/module, mark read locally                                     | mock banner, empty filter                          |
| Health                | `/health`              | existing health endpoint                                          | inspect service availability                                                     | loading, unavailable, error                        |

## API integration

`frontend/src/gateway.ts` is the single authenticated client:

- every call uses the relative `/api/v1/` prefix, proxied by Vite locally and by
  Nginx in deployment;
- the Keycloak access token is obtained per request and kept in memory;
- `Accept` includes `application/problem+json`;
- RFC 7807 fields (`detail`, `code`, `traceId`, `fieldErrors`) become an
  `ApiError`;
- 400/401/403/404/409/422 and 5xx receive French, actionable messages;
- aborted requests remain `AbortError` and are not shown as failures;
- 204 responses return `undefined`.

`frontend/src/useApiQuery.ts` provides one keyed request per view, aborts the
previous request when filters change, never shows a stale result under a new key,
and exposes an explicit `retry()`.

Mutation safety follows the contracts:

- Maintenance transitions send `If-Match: "<version>"`.
- Calibration measure writes and workflow transitions send `If-Match`.
- Stock receipts, consumptions and adjustments send a fresh `Idempotency-Key`.
- A 409 is presented as a reload/duplicate conflict, not as a generic failure.
- Role checks in the UI are convenience only; the API remains authoritative.

`AuthGate` shows a session-loading state, a Keycloak sign-in screen when anonymous,
and a retryable problem panel when the session cannot be established. The shell
also hides its navigation and palette until the session is authenticated, and no
business data is rendered before authentication.

## State coverage

- **Loading:** skeleton tables, busy auth panel, disabled primary actions while a
  mutation is in flight.
- **Empty:** explicit explanation plus the authorized next action; filtered empty
  states do not pretend the register is empty.
- **Validation:** persistent labels, inline field errors, server field errors and
  a problem summary; the server remains authoritative.
- **Permission:** 403 shows a dedicated message and no retry loop; navigation
  remains usable.
- **Conflict:** 409 explains that the record changed and asks for a reload.
- **Session expiry:** 401 asks the user to sign in again.
- **Network failure:** a retry action is offered; demo data is never substituted.
- **Mocks:** a banner and badge state that Documents/Notifications are not real
  laboratory evidence.

## Accessibility and responsive behaviour

- Skip link, visible 2px teal focus ring, keyboard-operable tabs, drawer and
  command palette.
- Palette is a labelled dialog with a text input, arrow-key selection and Escape
  handling. Tab is trapped inside; Escape closes it and restores focus to the
  trigger.
- Drawer scrim is a button with an accessible label; body scroll is not hijacked
  on operational screens.
- Touch targets are at least 44px on mobile; tables scroll inside their own
  container rather than widening the page.
- Status always combines colour, text and (where relevant) an icon; colour is
  never the only signal.
- `aria-live` is used for loading and result counts where the existing components
  support it.
- Breakpoints are content-driven at 1180px, 860px and 560px.
- All new CSS uses logical properties.

## Validation

Run from `frontend/`:

```text
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

At the time of writing:

- 21 test files, 147 tests, all passing;
- coverage: statements 90.95%, branches 86.14%, functions 90.47%, lines 91.56%
  (threshold 80%);
- TypeScript, ESLint, Prettier and the production build pass;
- `npm audit --audit-level=high` passes; 13 moderate dev-dependency advisories
  remain in the Vitest/mocker and ESLint `minimatch` chains;
- the build reports one main JS chunk of about 718kB (230kB gzip). Code-splitting
  the overview motion libraries is a follow-up, not a correctness blocker.

A local browser pass against Keycloak verified the public shell, authenticated
navigation, sign-out and the mobile drawer. This is not a Playwright end-to-end
or axe certification; a full journey against the deployed gateway and domain
services is still required before claiming production readiness.

## Known limitations

1. Documents and Notifications are local mocks because no OpenAPI contract exists;
   see `docs/frontend/documents-notifications-mocks.md`.
2. Overview counts are product copy, not live KPIs. They must not be presented as
   laboratory metrics.
3. The overview's motion libraries are imported eagerly; bundle splitting is a
   follow-up.
4. There is no dark theme, Storybook catalogue or automated accessibility gate.
5. The equipment screen retains its existing implementation and legacy classes;
   the new design layer wraps it without rewriting its behaviour.
6. The command palette currently navigates modules and the Health page; it is not
   a global record search.

## File map

| Path                               | Responsibility                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `frontend/src/App.tsx`             | shell, module routing, drawer, palette, Health route                                       |
| `frontend/src/design.css`          | visual system, layout, responsive and reduced-motion rules                                 |
| `frontend/src/ui.tsx`              | shared page header, badges, problem/empty/loading, table, drawer, tabs, fields, formatters |
| `frontend/src/motion.tsx`          | Anime.js/GSAP/Lenis primitives with reduced-motion guards                                  |
| `frontend/src/gateway.ts`          | authenticated fetch and RFC 7807 error mapping                                             |
| `frontend/src/useApiQuery.ts`      | keyed, abortable query state and retry                                                     |
| `frontend/src/useSession.ts`       | Keycloak session state and role list                                                       |
| `frontend/src/AuthGate.tsx`        | session loading/anonymous/error gate                                                       |
| `frontend/src/OverviewPage.tsx`    | editorial overview                                                                         |
| `frontend/src/MaintenancePage.tsx` | intervention and plan workflows                                                            |
| `frontend/src/CalibrationPage.tsx` | calibration, signature and CAPA workflows                                                  |
| `frontend/src/StockPage.tsx`       | products, lots, ledger and movements                                                       |
| `frontend/src/DocumentsPage.tsx`   | Documents and Notifications mock screens                                                   |
| `frontend/src/mocks.ts`            | labelled mock fixtures and types                                                           |
| `frontend/src/i18n/fr.ts`          | French module names and shared copy                                                        |

## Related documentation

- [Authentication, session and navigation gating](authentication-and-session.md)
- [Free component and animation audit](component-library-audit.md)
- [Documents and Notifications mock scope](documents-notifications-mocks.md)
- [Frontend redesign journal](../journal/2026-11-10-frontend-redesign-and-module-screens.md)
- [Authentication follow-up journal](../journal/2026-11-12-frontend-auth-gating-and-drawer.md)
