# Frontend redesign and connected module screens

Date 2026-11-10 (Africa/Casablanca).

## Request and starting state

The owner asked for a substantial frontend upgrade based on 22 component,
animation and design websites, with the pacing and craft of Anime.js and GSAP
showcases, real free components rather than invented placeholders, free imagery,
and complete module screens against the OpenAPI contracts already on `main`.
Loading, empty results, validation errors and permission errors had to be covered.
Documents and Notifications had to use clearly labelled mocks until Sultan
publishes their contracts.

Branch `mohamed` was clean apart from the in-progress frontend work. There was no
previously started screen beyond the connected equipment register, so that
register was treated as the screen to preserve and upgrade around. `main` was at
`cd5ff95` (stock ledger, gateway routes and delivery wiring).

## Executed

### Audit and free-asset selection

- Browsed and recorded all 22 sites: Aceternity UI, 21st.dev, React Bits, Skiper
  UI, Anime.js, MotionSites, GSAP, Kokonut UI, Componentry, 8bitcn, Cult UI,
  Animmaster Lib, Fontshare, Lucide, Godly, Responsively, Spline, Lenis, Unicorn
  Studio, Uiverse, Haikei and Motion.
- Recorded what each offers, what is free, what is paid, and what was actually
  integrated in `docs/frontend/component-library-audit.md`.
- Installed only free packages: `animejs@4.5.0`, `gsap@3.15.1`, `lenis@1.3.27`,
  `lucide-react@1.71.0`, `motion@14.12.0`.
- Downloaded Satoshi 400/500/700 WOFF2 files from Fontshare and six Unsplash
  photographs. Paid packs (Skiper Pro, Animmaster, Aceternity premium blocks,
  Kokonut Pro, React Bits Pro, MotionSites) were not copied.
- Kept plain CSS instead of adding Tailwind/shadcn to the existing Vite app.

### Application shell and design system

- Added `frontend/src/design.css` with the teal/lime editorial system, Satoshi
  display headings, IBM Plex Sans body text, logical properties, responsive
  breakpoints at 1180/860/560px and a reduced-motion block.
- Rebuilt the shell in `App.tsx`: sticky sidebar, mobile drawer, breadcrumb, top
  bar, command palette (`Cmd/Ctrl+K`), module navigation and the existing Health
  route.
- Added `OverviewPage.tsx` with a staged GSAP hero, Anime.js orbit and metrics,
  marquee, scroll-revealed bento sections, spotlight cards and Lenis smooth
  scrolling. Operational pages do not use Lenis or scroll reveals.
- Added shared components in `ui.tsx`: page header, status badges, problem panel,
  empty state, skeleton table, pagination, mock banner, metric card, drawer,
  field, toolbar, data table, tabs, inline notice and progress bar.
- Added `motion.tsx` with reduced-motion-aware `AnimatedNumber`, `Reveal`,
  `SpotlightCard`, `Magnetic` and `useSmoothScroll`.

### Connected modules

- Added `gateway.ts`: authenticated `/api/v1` client, RFC 7807 problem parsing,
  `ApiError` with status/code/trace ID/field errors, permission helper and French
  messages for 400/401/403/404/409/422/5xx.
- Added `useApiQuery.ts` (keyed, abortable, stale-safe, explicit retry) and
  `useSession.ts` (Keycloak session state and roles).
- Refactored `equipmentApi.ts` to use the shared gateway without changing the
  register's behaviour.
- Added `maintenanceApi.ts` and `MaintenancePage.tsx`: intervention list, filters,
  metrics, detail drawer, history, parts, declare, assign, start, resolve,
  validate, reject and cancel, plus preventive plans. Transitions send `If-Match`.
- Added `calibrationApi.ts` and `CalibrationPage.tsx`: calibration list, measures,
  SHA-256 signature verification, measure entry, submission, decision, control
  plans, non-conformities and CAPA actions. Writes and transitions send `If-Match`.
- Added `stockApi.ts` and `StockPage.tsx`: product catalogue, levels, lots,
  movement ledger, expiring lots, receipts, FEFO consumptions and adjustments.
  Movements send `Idempotency-Key`.
- Added `AuthGate.tsx` for session loading, anonymous sign-in and retryable
  session errors; no business data is rendered before authentication.
- Added `DocumentsPage.tsx`, `NotificationsPage.tsx` and `mocks.ts` with explicit
  “maquette” labelling and no network calls. The contract gap and proposed shapes
  are documented in `docs/frontend/documents-notifications-mocks.md`.

### Tests and formatting

- Added/updated tests for the gateway, query hook, session hook, UI primitives,
  motion primitives, auth gate, command palette, overview, maintenance,
  calibration, stock and the mock screens.
- Added test-environment polyfills for `matchMedia`, `ResizeObserver` and
  `IntersectionObserver`.
- Expanded the Vitest coverage scope in `vite.config.ts` to the new production
  modules.
- Fixed accessible names, problem-panel field details and status assertions after
  the first run, then added workflow coverage for maintenance transitions,
  calibration measures/signature/CAPA and stock movements.
- Ran Prettier over `frontend/src`; the final format check passes.

### Authenticated shell and mobile drawer

- The sidebar, mobile menu, palette trigger and command palette now render only
  after `useSession()` reports an authenticated session. Anonymous visitors keep
  the public overview, `/health` and a sign-in or retry action. The sidebar footer
  adds a sign-out action that returns to the public shell.
- Documents and Notifications opened directly are wrapped in `AuthGate`.
- The mobile drawer closes from its X, the scrim, Escape or a module selection.
  It locks body scrolling while open and exposes `inert`/`aria-hidden` when
  closed so off-screen links cannot receive focus.
- Added tests for anonymous navigation hiding and both drawer close paths; the
  App and Health tests now mock an authenticated session.
- Made Keycloak initialization retryable: a rejected `init()` or OIDC config
  fetch now clears the cached adapter and promises, so the “Réessayer” action can
  recover from a transient identity-provider failure instead of replaying the
  cached error.
- Detailed behavior and local verification steps are in
  [`authentication-and-session.md`](../frontend/authentication-and-session.md);
  the follow-up investigation is in the
  [2026-11-12 journal](2026-11-12-frontend-auth-gating-and-drawer.md).

## Validation

From `frontend/`:

```text
npm run typecheck      pass
npm run lint           pass (0 warnings)
npm run format:check   pass
npm test               21 files, 147 tests, pass
npm run build          pass (Vite 8.3.4)
npm audit --audit-level=high  pass; 13 moderate dev-dependency advisories remain
```

Coverage:

```text
Statements  90.95%
Branches    86.14%
Functions   90.47%
Lines       91.56%
```

The production build emits one main JS chunk of about 718kB (230kB gzip). Vite
warns that it exceeds the 500kB advisory limit. This is recorded as a follow-up:
the overview-only motion libraries should be split from the operational bundle.

## Limitations and open work

- **Documents and Notifications are blocked on contracts.** Both backend services
  contain only bootstrap classes. The screens are labelled mocks and must not be
  presented as live data.
- **No Playwright/axe certification in this increment.** Component and adapter
  tests pass, but a real browser pass against the deployed gateway, Keycloak and
  the three domain services is still required before claiming production
  readiness.
- **Overview metrics are copy, not KPIs.** “6 modules”, “4 APIs” and “100%” are
  product statements, not live measurements.
- **The equipment register keeps its existing implementation.** The new design
  layer wraps it; its legacy CSS remains in `styles.css`.
- **No dark theme, Storybook or i18n framework.** French copy remains in
  `i18n/fr.ts` and page-level labels.
- **Moderate dev-dependency advisories.** `npm audit --audit-level=high` passes
  (no high/critical), but 13 moderate advisories remain in Vitest/mocker and the
  ESLint `minimatch` chain. They are development dependencies, not production
  runtime packages; upgrading them is a separate dependency change.
- **Command palette scope.** It navigates modules and the Health page; it is not a
  global record search.

## Files added or changed

- Audit and design documentation: `docs/frontend/component-library-audit.md`,
  `docs/frontend/ui-redesign.md`,
  `docs/frontend/documents-notifications-mocks.md`.
- Frontend source: `gateway.ts`, `useApiQuery.ts`, `useSession.ts`, `ui.tsx`,
  `motion.tsx`, `AuthGate.tsx`, `CommandPalette.tsx`, `ModuleIcon.tsx`,
  `OverviewPage.tsx`, `MaintenancePage.tsx`, `CalibrationPage.tsx`,
  `StockPage.tsx`, `DocumentsPage.tsx`, `mocks.ts`, the three API adapters,
  `design.css`, `App.tsx`, `main.tsx`, `i18n/fr.ts`, `vite.config.ts`.
- Assets: `frontend/public/fonts/` (Satoshi) and `frontend/public/media/`
  (Unsplash).
- Tests: the new/updated `*.test.ts(x)` files under `frontend/src/`.

## Review

Pull request: <https://github.com/LahsenAitOiahmane/LabSphere/pull/54>, opened
2026-11-11 from `mohamed` into `main`. The implementation commit is `47ab8b3`;
this journal entry is a follow-up commit on the same PR. CI must pass on the
current head and only the repository owner merges `main`.

## Next steps

1. Merge the reviewed frontend PR into `main` through the normal owner review.
2. Publish the Documents and Notifications OpenAPI contracts, then replace the
   mocks with gateway adapters using the checklist in the mock document.
3. Split the overview motion bundle and re-measure the initial route payload.
4. Run a real browser journey against the deployed stack and record the evidence.
5. Add automated accessibility checks and critical-flow Playwright coverage.
