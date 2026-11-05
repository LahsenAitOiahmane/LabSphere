# PR31 follow-up review: source corrections and deployment handoff

Date: 2026-11-05, Africa/Casablanca. Reviewed head:
`6f517d276afdfd51a52a789e9197658ec86b8849` on sultan. Accepted main:
`9892d19e044196737d640aa520fbbb07303b8bf2`. Previous review:
`bb5e2065e63c2c3509eee74d7102b3beb0573b82`.

**Recommendation: the requested source corrections are implemented and pass the
checks below. Hold the public feature merge until platform prerequisites are
prepared and the metadata check has a fresh successful result.** No new blocking
code defect found in the reviewed incremental changes; this is not a new full
security audit of the unchanged equipment implementation.

## Previous findings reassessed

| Finding | Current evidence | Assessment |
| --- | --- | --- |
| Main integration/conflicts | Current accepted main is an ancestor; GitHub reports MERGEABLE. Workflows, frontend/Dockerfile and reusable backend/Dockerfile identical to current main. | Corrected. Security fixes/CI retained. |
| Browser login used compiled localhost | auth.ts reads same-origin auth-config.json in production, checks required fields and HTTPS, rejects loopback/credential-bearing URLs. Fresh production bundle contains no localhost:8081. | Source defect corrected. Environment configuration still required. |
| Filters/page lost on reload/history | Register reads URL at mount, uses controlled draft fields, serializes search/page/size/archives and restores on popstate. New shared URL/remount/back/forward tests pass. | Corrected for reviewed cases. |
| Undocumented privileged controller adoption | docs/equipment-deployment.md documents DB/schema/Flyway/secret/gateway/issuer, operator sequencing and rollback limitations. | Handoff documented; installation and public validation remain unexecuted. |
| PR title/body placeholders | Real Jira keys, scope, validation and explicit Azure limitations present. | Corrected. Metadata check discrepancy remains below. |

## Remaining release prerequisites (platform work)

1. `frontend/public/auth-config.json:1` deliberately contains `{}`. Until an
   operator supplies reviewed public URL/realm/client configuration, the deployed
   equipment workspace displays an identity configuration error. This is an
   acknowledged fail-closed prerequisite, not proof that public login works.
2. Prepare narrow public HTTPS Keycloak routing, exact SPA callback/logout/web
   origins, audience and role/pole claims, CSP compatibility and matching JWT
   issuer. `infra/delivery/delivery.py:119` still uses the local development
   issuer; the proposed public deployment must override/adopt a real public
   issuer while preserving internal JWK retrieval and private admin ports.
3. Review/adopt the installed root controller's DB URL, dedicated SQL role,
   configtree secret and gateway upstream changes. Source merges intentionally
   do not replace this controller automatically. Coordinate its timer/active run,
   preserve prior manifest/controller and verify secret access without printing
   its value. Do not install unaccepted PR code blindly as root.
4. Verify existing database schema/ownership and a recoverable backup before
   initial Flyway V1 migration. No clean/drop/volume deletion; image rollback
   alone does not undo migrated data. The guide now states these limits.
5. After coordinated acceptance, require exact-main CI and normal automatic
   build/scan/health promotion, then actual public browser login/refresh/logout,
   equipment creation/persistence, scoped access/price masking and URL history.

These prerequisites are now accurately disclosed by the developer. The frontend
code can remain environment-neutral; no private credential or hard-coded Azure
secret belongs in its JSON or bundle. Platform preparation is the next coordinated
task, rather than repeatedly asking the developer to invent deployment settings.

## CI and metadata

- Exact-head push CI41951679362 and PR CI41951685119: all four jobs pass
  (Backend quality, Frontend quality, Platform safety, Secret scan).
- Successful metadata41951780607 emits all four current title keys. Another
  older-created metadata run41951685120 was rerun as attempt2 and failed generic
  event validation at02:03UTC. Current REST PR metadata independently passes
  `verify_pr_metadata.validate_event`, returning SCRUM-122/77/78/80.
- An older event snapshot is a plausible explanation for the failing rerun;
  its original event payload was not retrieved, so the exact cause is not proven.
  Trigger a fresh edited-PR metadata run (e.g. a meaningful description update),
  and inspect its success. Do not disable the check or infer all checks green.
- GitHub reports MERGEABLE and BLOCKED. This is not a code conflict; it does not
  independently establish every protection reason. Existing owner controls stay.

## Independent local verification

Fresh detached ignored checkout; no changes pushed to sultan or main.

- npm ci --ignore-scripts succeeds; audit reports13 moderate findings. No force
  audit fix, dependency upgrade or package-lock edit performed.
- npm test with one thread worker: **41 tests / 8 files pass**. Configured
  instrumented scope100% lines,96.30% branches; not whole-product/E2E coverage.
- npm run typecheck and npm run build pass. Searched actual generated dist:
  no localhost:8081 occurrence; shipped auth-config.json remains empty as stated.
- Delivery Python suite28 tests pass; build-policy suite64 tests pass.
- git diff --check clean; detached source remains unchanged.
- Hosted frontend job log independently confirms41 tests and hardened image
  HTTP/assets smoke success. Both code workflows completed successfully.
- Docker Desktop Linux engine unavailable locally. No fresh local full backend
  image build or installed-controller/public-login/DB migration test claimed.
  Existing hosted Maven and image checks are separate evidence. The author's
  local real-browser scenario remains author-reported, not rerun by this review.

No PR approval/comment/merge, developer-ref edit, VM configuration/deployment or
public identity change was made. Evidence journal:
docs/journal/2026-11-05-review-updated-pr31.md. Jira receives a factual review
checkpoint without marking the feature Done or claiming deployment.
