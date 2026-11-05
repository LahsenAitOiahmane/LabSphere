# Prepare Azure for equipment PR31 without merging it

Date: 2026-11-05, Africa/Casablanca.

## Authorization and boundaries

User requested the Azure prerequisites be made ready while PR31 stays open.
Prepare public identity routing/runtime settings, database/backup validation and
reviewed operator controller configuration. Do not merge or deploy PR31, reset
developer branches, print credentials, weaken scans or expose admin/data ports.

## Executed discovery

- Read AGENTS.md, edge/delivery/backup runbooks and exact reviewed PR31 deployment
  guide. Read Azure Compute routing skill to assess fit: it excludes application
  setup, and this existing custom VM workflow is not azd; no skill workflow applied.
- SSH succeeded. Current release9892d19, all12 containers healthy, timer active,
  no active delivery,102GiB free. PR31 remains open at6f517d2.
- Inspected only safe Docker labels/mounts/network metadata and service definitions.
  Dependencies use /srv/labsphere/deploy/dependencies/compose.yaml; admin bridge
  gateway172.19.0.1, Keycloak loopback8081; private health9000.
- Read existing backup implementation: backup mode also performs isolated restore
  and seven-verified-set retention. No live restore or volume deletion involved.
- Queried main and merged origin/main normally into lahsen; preserved all existing
  dirty/untracked journals. No main push or developer-ref modification.
- First guessed keycloak/start.sh path absent; read actual entrypoint.sh instead.
  A shell-quoted client metadata query lost SQL quotes and failed read-only; use
  a reviewed Python probe for subsequent parameter-safe queries.
- Consulted official Keycloak reverse-proxy, hostname, health and management
  documentation: fixed HTTPS hostname/context, overwritten trusted proxy headers
  and explicit management-relative-path preserve private readiness. Also read
  bootstrap-admin recovery documentation for context; no recovery action authorized
  or executed. Preserve existing administrator MFA; do not bypass it.

## Intended configuration / next steps

Same-origin https://172.208.106.244/auth for only cac browser protocol/login/static
paths; raw/master/admin/management paths remain blocked. Dedicated public PKCE
SPA client and runtime JSON without secrets. Verify existing SQL role/schema and
secret authentication, fresh backup/restore, opt-in root-owned controller profile
for public issuer/internal JWKS/equipment DB/gateway. Keep normal exact-main gates.
Record actual changes/tests, rollback and readiness limits as work progresses.

No new cloud resource or paid service planned; existing VM/storage/build/download
costs continue. A brief controlled Keycloak restart may be required. Back up each
operator file before replacement and restore validated configs on failure. No
feature migration to the live database before its accepted deployment.

## Executed preparation and validation

- Created a reviewed metadata probe, transferred via SCP and ran with sudo.
  Existing svc_equipment is login-enabled/nonsuperuser and owns equipment schema;
  zero equipment tables. Actual TCP password authentication plus schema USAGE/
  CREATE and denial of Keycloak CONNECT passed. No password content read to chat.
  Existing master lahsen-admin has one OTP credential; no existing service admin
  client exists. No bootstrap/recovery was used by the assistant.
- Triggered existing postgres backup service; set
  /srv/labsphere/backups/postgres/20261105T142332Z-d8c58018 passed isolated restores
  for cac/keycloak/postgres, OTP recovery and service isolation in13.62s. Disposable
  restore container removed by existing verified cleanup; existing retention only.
- Implemented fixed opt-in root-private delivery runtime profile, retaining main/
  CI/image/health gates; public issuer/internal auth JWKS and equipment-only DB
  secret plus gateway upstream. Missing profile preserves baseline; invalid
  profile/unsafe file fails closed. Added3 policy regressions (suite29 passes).
- Added same-origin public config and narrowly allowed cac browser identity
  routes, preserving raw/master/admin/management blocks and forged-header
  overwrite. Updated one old edge test forbidding all Keycloak proxying to assert
  the new bounded allowlist and no management proxy. Edge11 tests pass.
- Added operator installer/configure/check tools and dedicated public PKCE client
  definition. Laptop mode remains start-dev; only reviewed Azure override uses
  server start, explicit auth path, management root and observed trusted gateway.
  CI now includes identity policy tests. No shared business/demo user created.
- Transferred only whitelisted operator source/config files in a tar to the VM.
  Real pinned nonroot/network-none Nginx TLS syntax fixture passed. Ran reviewed
  operator installer: paused timer, confirmed inactive, snapshotted files under
  /srv/labsphere/config/identity/operator-before-1793889082574912967, validated
  root profile/current-image rendered manifest and dependency Compose config,
  restarted only Keycloak, waited healthy and reloaded Nginx; timer resumed.
  Existing app current.json stays9892d19; no PR31 image, migration or application
  manifest was applied. Synced the final regular-file controller guard under a
  second short timer pause, then resumed timer; no active delivery at replacement.
- Public OIDC discovery issuer/endpoints are correct https IP/auth; forged proxy
  header probe unchanged; public master/admin/management/account/raw routes404.
  /auth-config.json200 and exact nonsecret config, with no-cache and no-store;
  an initial checker read only the first Cache-Control header and failed. Read all
  values after inspection; corrected probe passes. A prior probe before installer
  completed also failed against the still-old edge; no false successful claim.
- Re-ran existing full external edge probe: valid HTTPS/application/two assets,
  HTTP308, fresh12up and all13 internal tested ports unreachable; expected API401
  and raw/admin404. Actual readonly equipment secret mount is readable by UID10001
  in a disposable network-none/capless/nonroot container; never echoed its value.
- Timer observed DELIVERY_UNCHANGED9892d19 after operator install, as intended.
  Application container start times unchanged; Keycloak healthy after restart.
- Local delivery29, identity initially5 and later8, edge11, build-policy64 tests
  pass. Git Bash syntax check of changed entrypoint passes; diff check clean.

## User-reported MFA/login problem and recovery preparation

User ran private configure_identity.py: generic HTTP400, then reported forgetting
lahsen-admin password. No successful admin authentication/client configuration
or readiness marker claimed from that attempt. Never asked for password/OTP here.

Prepared a separate owner-invoked recovery helper and verified CLI help for the
installed Keycloak bootstrap-admin service options (help only, not bootstrap).
The helper requires the owner's private TTY/new password confirmation, existing
OTP, recent verified backup and inactive delivery. It uses documented stopped-
server temporary service-client recovery, secret over stdin/environment rather
than arguments, loopback reset-password for exactly existing lahsen-admin, retains
OTP, then deletes/verifies absence of that temporary client. Recovery credential
state is root-private only until deletion succeeds; errors retain private evidence
for explicit cleanup. New human password never written by the helper. Added
boundary tests for captured invocation, unrelated-client rejection and withholding
state deletion until actual account absence. All8 identity tests pass.

Installed only root-owned0700 recover_admin.py alongside configure helper. **The
assistant did not execute account recovery or reset any password.** Asked owner
to run recovery in private SSH, then configuration with their new password and
existing OTP. Results pending; no claim of completed realm/client setup yet.

## Recovery / source acceptance

Operator file snapshot inventory records exact targets/prior files. Restore only
those with timer paused/inactive; recreate Keycloak with previous override if it
existed, otherwise prior base config; nginx -t/reload and resume previous timer.
Realm/client updates have separate before-client snapshots when private setup
runs. No live DB restore or destructive migration. Do not publish backup/recovery
credentials or use bootstrap recovery merely to bypass a known MFA login.

Source changes and prior uncommitted evidence will be submitted for owner review;
PR31 remains open. Full public identity/client readiness needs owner MFA command
success plus independent PKCE login-page/resource verification. Feature business
flows and actual migration remain post-acceptance checks, not supplied by12up.

References: https://www.keycloak.org/server/reverseproxy,
https://www.keycloak.org/server/hostname,
https://www.keycloak.org/server/management-interface,
https://www.keycloak.org/server/bootstrap-admin-recovery.

## Recovery corrections and explicit operator takeover

User reported first recovery401 and repeated cleanup401. Safe metadata probe
independently found **no recovery client created**; password reset therefore had
not run. Bootstrap's implicit rebuild exited0 before client creation. Corrected
helper to require actual client existence after bootstrap, and allow cleanup of
only its stale private file after independently verified zero clients. Cleanup
executed successfully; no temporary administrator existed to delete at that point.
A diagnostic shell quoting attempt failed before the remote probe; used source
files/SCP instead. Never printed private recovery JSON, credentials or raw tokens.

Built optimized recovery-only image from the exact official pinned Keycloak base,
without live data, credentials or COPY. A network-none unreachable fake DB probe
proved real CLI failure. User's second retry then exposed different persisted
http-relative-path/management-path build settings in actual Compose; no client
was created, and corrected cleanup removed stale state. Matched those build-time
paths in the image too and reran the negative fixture successfully. New immutable
recovery image63fbbbbba706f0df8d2221a9a3eeedbf97f3c77701bc2e798964ddb82ea6411d.
Live Keycloak server image unchanged. Added a reproducible build/check tool and
context whitelist; recovery code only accepts root-owned immutable image config.
Identity suite now9 tests including stale-uncreated-client cleanup; all pass.

User explicitly requested root take over recovery/configuration without further
manual prompts. Added a separately explicit root --operator-prepare mode: random
new human password saved ONLY in root-private VM file, existing OTP preserved,
temporary service admin used for bounded reset/client configuration then deleted
and absence checked before readiness. No password/OTP sent to chat. This source
mode is never called by CI, delivery or a public endpoint. Executed operator mode
after that authorization; result pending at this checkpoint. Older statements
about assistant not running live recovery are superseded only by this new explicit
authorization/action, not by an assumption of missing credentials.

Reorganized environment augmentation as operator_manifest after the accepted
source baseline manifest, so the platform preparation does not rewrite PR31's
business manifest block. Current main/CI gates and equipment-only secret remain.
Final controller copy/CI/public verification will be recorded after recovery.

## Final live preparation success / source CI follow-up

Further sanitized diagnosis found the inherited bootstrap-admin username without
its password caused the bootstrap CLI to reject configuration. Recovery one-off
now unsets ONLY those obsolete initial-bootstrap options; regular server config
unchanged. After user explicitly authorized root takeover, the assistant executed
--operator-prepare successfully: existing lahsen-admin password reset, OTP retained,
dedicated public client/profile/mappers configured, temporary recovery client
deleted and absence verified, sanitized readiness published. New random password
exists only in root-owned0600 VM file under root0700 identity state. Its contents
were never read or printed to tools/chat. User need not run more setup commands.

Independent final checks:
- All clients show no recovery service client; master OTP count remains1;
  no recovery-private credential state remains. Password file permissions600root.
- Public check with --client-ready passes actual PKCE login page and assets,
  exact HTTPS discovery/certs and forged-header/negative admin/master/management
  routes. Full edge check passes:12up, HTTPS/assets,308 and13 inaccessible raw ports.
- Final installed controller SHA256
  1c9cd6965825e04f54a6b06c73227f3beca6d375ea9342daefad63bef30f6718 matches
  operator_manifest source. Root-rendered current-image manifest validates all
  issuer/JWKS/DB/secret/upstream values; Docker Compose config --quiet passes.
  Private master's discovery issuer is http://localhost:18081/auth/realms/master.
  Timer resumed and observed UNCHANGED9892d19. Application release stays9892d19.
- Triggered another backup after identity changes; all3 DB restores/OTP/isolation
  pass13.33s, temporary restore container removed and existing seven-set retention
  removed one old verified set. No live restore or equipment migration. Schema
  remains empty with correct role/secret isolation.
- Created/attached PR43, initial sourced76caac13728a933c59e7d7a6f465b2812ec427e,
  normal non-force owner lahsen push. Existing protected-ref owner bypass notice,
  no protection edit/main merge. Preserved/versioned prior journals/review notes.
- Appended a factual operator preparation section to existing PR31 description,
  preserving its body/source and open state. This authorized preparation metadata
  refresh triggers fresh Jira-linkage42052196935 SUCCESS. No code/branch/approval
  edit or feature merge. PR31 still6f517d2, targeting accepted main9892d19.

Initial PR43 CI42051608912 and push42051595250 pass frontend/platform/secrets but
fail backend runtime-base scan on newly reported CVE-2026-109518: apt/libapt-pkg6.0
installed2.4.14, fixed2.4.15ubuntu0.1. Downloaded backend-reports JSON artifact into
ignored .tools for evidence. Ubuntu's official CVE page confirms Jammy fixed
version. Patched both matching pinned Java21 runtime recipes via signed repos,
minimum assertions for both APT packages, and disabled retries during bootstrap
patching (the documented attack requires retries). No severity ignore, gate
removal or Java major change. Existing parity tests extended; reverify exact-head
Linux build/scan before source acceptance. This patch is not yet in running app
images; next owner-accepted main build/scan/promotion must deliver it.

Source: https://ubuntu.com/security/CVE-2026-109518.
