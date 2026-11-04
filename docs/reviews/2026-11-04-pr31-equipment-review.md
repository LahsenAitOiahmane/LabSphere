# PR31 review — equipment register, gateway and frontend

Date: 2026-11-04 (Africa/Casablanca). Reviewed head
`bb5e2065e63c2c3509eee74d7102b3beb0573b82`, branch sultan. Current accepted main
for comparison: `15d526d9819f68b6e507f6d61d537abd36cf4e7c` (owner merged PR32).
Assessment is tied to these revisions, not future branch updates.

Recommendation: **request corrections before accepting PR31 as a working Azure
increment**. The architecture is coherent, but passing source tests do not resolve
the merge conflicts, public login configuration or operator delivery handoff.
Do not overwrite Sultan's branch or deploy his unaccepted source to test it.

## Findings, highest impact first

### P1 — Public frontend cannot use the compiled localhost identity endpoint

Location: [auth.ts lines4–8](https://github.com/LahsenAitOiahmane/LabSphere/blob/bb5e2065e63c2c3509eee74d7102b3beb0573b82/frontend/src/auth.ts#L4).

The new default EquipmentWorkspace invokes Keycloak check-sso and login through
`VITE_OIDC_URL || 'http://localhost:8081'`. The unchanged frontend Dockerfile has
no build argument/environment/runtime configuration supplying VITE_OIDC_URL.
Fresh local production build confirms `http://localhost:8081` is embedded in its
generated JavaScript. On the public Azure interface, localhost means the visitor's
PC, not the Azure Keycloak container. The realm JSON allows only localhost5173
redirects, the existing public edge blocks `/realms`, and current CSP allows only
self by default. It is not a functioning public login path merely because the
local browser demo passes.

Correct before public acceptance: explicit reviewed deployment identity config,
a trusted HTTPS browser-reachable identity origin, narrow redirect/logout/web
origins, appropriate CSP connect destinations, and matching public JWT issuer in
gateway/equipment while preserving internal JWK retrieval. Do not solve this by
exposing raw Keycloak admin/management ports or weakening JWT/CSP checks. Test a
real login/refresh/logout from the public dev UI without a local Keycloak/tunnel.
If this PR intentionally stays laptop-only, retain the deployed usable mode until
the separate public-auth prerequisite is complete; do not present it as ready CD.

### P1 release prerequisite — New DB/gateway manifest is not adopted by the installed controller

Location: [delivery.py lines123–131](https://github.com/LahsenAitOiahmane/LabSphere/blob/bb5e2065e63c2c3509eee74d7102b3beb0573b82/infra/delivery/delivery.py#L123).

Equipment now requires a real datasource/Flyway at startup. Only the proposed
controller changes add the container PostgreSQL URL, configtree secret and gateway
upstream. The actual root-installed controller does not contain these settings;
main's source delivery.py intentionally does not auto-replace the root controller.
With the unchanged installed manifest, the new service defaults to container-local
localhost15432 without its password mount, and the gateway defaults to its own
localhost8082. Thus merging source alone cannot deliver a healthy connected stack.

This is an acknowledged release prerequisite, not a hidden claim of a new code
defect: equipment README206–216 explicitly requests operator adoption. Before
merge/deploy, turn it into an agreed, reviewed operator procedure with no running
delivery race, preserve the fixed controller/security policy, validate secret
mount access and DB migrations, then demonstrate exact-main rollout/recovery.
Do not blindly execute arbitrary PR controller code as root.

Read-only guest metadata confirms the named secret file exists with mode0444,
root:root; its contents were never read. Therefore this review does **not** claim
that UID10001 cannot read it. Actual mounted-runtime validation remains necessary.

### P2 — Connected register drops URL filters and pagination

Location: [EquipmentWorkspace.tsx lines157–164](https://github.com/LahsenAitOiahmane/LabSphere/blob/bb5e2065e63c2c3509eee74d7102b3beb0573b82/frontend/src/EquipmentWorkspace.tsx#L157)
and search update181–185.

Register initializes q/pole/type/status empty and page1, regardless of the URL;
search/page changes only update React state, with no History API/popstate
synchronization. The older demo component has this behavior, but is now behind
`demo=true` rather than the default live register. Reload/share/back/forward loses
the live user's search context. Jira SCRUM-78 explicitly requires coherent URL
state and pagination; its current Done status is not proof this path satisfies it.

Fresh review-only Vitest regression probe:

```text
URL: /?module=equipment&q=raman&page=2
Render authenticated Register with mocked API/catalog transport.
Expected first request: q=raman, page=2
Observed first request: q='', page=1
Result: 1 failing regression test, assertion mismatch (not a worker startup failure).
```

Correct with a live API-code-aware URL parser/serializer, controlled form state and
popstate handling; reset page on filter changes and test reload, shared links and
history navigation. Do not blindly reuse demo labels as server enum/catalog codes.

## Additional merge/process blockers

- GitHub reports CONFLICTING/DIRTY. Read-only git merge-tree independently finds
  conflicts in docs/contracts/equipment-search.md, frontend/src/App.tsx and
  frontend/vite.config.ts. Merge latest main into sultan normally and resolve
  deliberately. Preserve PR32's Brotli patch/new OS-base scan and both old/new
  coverage inventories; no force push/reset or blanket ours/theirs resolution.
- Title is only `Sultan`; body is the untouched template with SCRUM-placeholder
  and unchecked items. Rename with real task keys, scope, actual validation,
  operator prerequisites and rollback. For example start with
  `feat(equipment): SCRUM-78 connect equipment register`, adding actual backend
  story keys after confirming scope. Do not invent issue assignments.
- At review, four successful checks belong to source-push CI41907090837. No
  pull_request CI or Jira linkage run was returned for this exact head. Require
  fresh current-main integration/exact-head checks and metadata after conflict
  resolution; do not treat an old source-green screenshot as merged acceptance.

## What is logically sound / scope

This is **one substantial business-service implementation (equipment)** plus
gateway relay, connected frontend, SQL migration, local identity setup and tests.
It does not implement another maintenance/calibration/stock/document/notification
domain merely because those skeleton services already exist.

Positive concrete mechanisms reviewed:

- Controller/application/domain/persistence split; server-enforced role and pole
  filtering before pagination, unavailable/forbidden/validation handling.
- Prepared query parameters and escaped literal wildcard search.
- Transactional idempotent creation, advisory request lock, atomic code sequence,
  optimistic version checks and soft archive transition guards.
- Same-transaction audit/outbox; documented outbox publication is still future
  work, not incorrectly reported as RabbitMQ delivery.
- JWT signature/issuer/audience validation shared by services, in-memory browser
  tokens and PKCE; readonly role data redacts purchase cost.
- Real disposable PostgreSQL tests, signed-JWT/JWK HTTP test and bounded proxy
  body/response handling; no developer source/DB modified by this review.

These observations are not an exhaustive security audit or formal correctness
proof. No unsupported SSRF/SQL-injection finding is asserted from raw string
patterns alone; downstream validation and framework firewalls must be considered.

## Verification performed independently

- Detached ignored local review checkout at exact PR head; no modifications pushed
  to sultan. Git merge-tree only writes local Git merge objects, not branch refs.
- Laptop npm ci --ignore-scripts: succeeds; audit reports13 moderate findings,
  not a High/Critical gate failure. Do not run npm audit fix --force blindly.
- npm run typecheck and npm run build: succeed; generated bundle confirms default
  localhost identity URL. No public deployment of that bundle.
- Original source suite: npm test -- --maxWorkers=1 --no-file-parallelism
  --pool=threads succeeds,33 tests/8 files. Measured configured scope100% lines,
  96.13% branches; not whole-product/E2E coverage. This exact run on Windows passes,
  without claiming all historic Windows startup problems are permanently solved.
- PR-head Python delivery21 tests pass; equipment-demo3 offline tests pass.
- Separate URL restoration probe added only to ignored review checkout fails as
  expected above; it is not part of the friend's commit or cleanup PR.
- Hosted source-push CI41907090837 passes all four jobs. Backend tests read in
  detail; no fresh local Maven/PostgreSQL/real-Keycloak E2E/full visual/a11y rerun
  claimed. Existing author's browser results remain author-reported evidence.

## Message to send Sultan

> Merci pour le registre équipements : la séparation backend, les transactions,
> les droits par pôle, les tests PostgreSQL et le frontend connecté sont cohérents.
> Avant fusion, merci de : (1) merger main dans sultan et résoudre les trois
> conflits sans perdre le correctif Brotli/les contrôles CI ; (2) prévoir la
> configuration OIDC HTTPS de l'environnement Azure, car le bundle cible encore
> localhost8081 ; (3) coordonner l'installation revue du contrôleur pour les
> paramètres PostgreSQL/secret et la route gateway ; (4) conserver les filtres et
> la page du registre réel dans l'URL, avec tests de rechargement/historique ;
> (5) renseigner les vraies clés Jira, le périmètre, les preuves et les prérequis
> dans la PR. Les tests existants passent, mais ces points ne sont pas couverts
> par leur résultat vert. Les événements outbox ne sont pas encore publiés.

## No external review mutation

No PR31 approval/rejection/comment/merge, Jira status/assignee change or developer
branch edit was posted by this review. Owner can forward the feedback above.
The separate requested CodeQL cleanup has its own reviewed change and journal.

## Separate current-main deployment checkpoint (not a PR31 finding)

Owner-merged PR32/main15d526d passed exact-main CI41909040457. Normal VM delivery
then built/scanned the seven backend images successfully (seven retained success
summaries) and built the frontend. At20:51UTC its frontend scan failed on the
pinned Alpine/Nginx base: Trivy reports brotli-libs1.2.0-r1, curl/libcurl8.22.0-r0,
libexpat2.8.5-r0 findings, among its output. This is existing shared container
maintenance, not a defect introduced by Sultan's new equipment business logic.
The installed release remainscc76e43 and automatic retry/backoff remains active.

Therefore PR32's backend fix is verified through real VM image scans, but the
whole new deployment is **not** healthy/promoted yet. A separately authorized,
reviewed frontend-runtime base update/scan is still required; it is not silently
added to the CodeQL-removal PR or bypassed. Never infer public feature availability
from any of these green source-test counts.
