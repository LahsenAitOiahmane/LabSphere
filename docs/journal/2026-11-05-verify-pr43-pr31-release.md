# Verify merged platform preparation and equipment release

Date: 2026-11-05, Africa/Casablanca.

## Authorization and source identity

User reports merging PR43, updating sultan from main and accepting PR31. Task:
verify integration/CI, automatic Azure rollout, migration and public interface.
Do not reset branches, re-reset administrator password, print secrets or claim
full business acceptance from container health alone. Preserve prior dirty journal.

## Actual checks at start

- Read AGENTS.md, git status and GitHub PR/branch metadata.
- PR43 independently MERGED at15:26:32UTC -> main74565e640964cc70492f174d152b1999811bddcb.
- PR31 independently MERGED at15:46:41UTC -> maind60c7bbcb454cd2c1361adebe63d7f5e8bceda0e;
  reviewed updated sultan head902f0da11a483a390a79db74769250316e30c5b7.
- `git fetch origin main sultan`; created detached ignored review checkout
  .tools/review-main-d60c7bb, leaving tracked source/user branch untouched.
- PR31 source-push42057294244 and PR42057306118 CI all four jobs pass;
  metadata42057306658 passes. PR43 main CI42055014409 passed. New exact-main
  equipment CI42058421663 initially running. Filtered by ci.yml after initial
  run list was crowded by unrelated Dependabot update jobs.
- SSH current.json already records successful PR43 main74565e6; all12 containers
  healthy, timer active,100GiB free. Controller waits for d60c7bb's exact main CI,
  correctly keeping the previous release at this checkpoint. No manual trigger.

## Validation in progress

Check updated branch ancestry/tree equality and the accepted-source operator
manifest against the installed profile. Observe normal CI/build/scan/promotion,
verify Flyway success/ownership without exposing row data, check HTTPS/identity/
private boundaries and actual frontend rendering. Distinguish source checks,
observed live rollout and any authenticated business tests not yet possible.

## Changes / cost / recovery

Initially read-only checks, local ignored Git objects/review checkout and this
journal only. No cloud resources, ports, credentials, identities, role assignments,
shutdown schedule or live application data changed. Existing VM/storage/build
costs continue. Controller retains prior release for build/scan failures and
supports app rollback; do not remove markers/weaken scans or drop migrations.
Record actual outcome, issues/solutions and next steps below before completion.

## Integration verified

- Normal ancestry check proves accepted PR43 main74565e6 is included in sultan902f0da.
  `git diff --quiet origin/main origin/sultan` exits0: identical file contents,
  despite different squash-merge commit identities. No branch edit needed.
- Frontend/business-service/gateway source in updated sultan is identical to
  previously reviewed6f517d2. Changes since that review integrate the operator/
  security preparation, not unreviewed new business functionality.
- Exact merged main CI42058421663 completes SUCCESS on d60c7bb, all four jobs.
  The normal timer starts its delivery at15:53:37UTC; no manual trigger used.
- Compared canonical effective manifests for fixed dummy image IDs: installed
  controller with actual root profile and accepted source with same profile both
  SHA25665c46b597dd851db07dfdb99423656becfcab62fcb9a2d415e5fbd6862cfc2db.
  Thus no missing operator DB/gateway/issuer adoption or root reinstall required.
- Read-only SQL probe before promotion: equipment schema still empty/migration
  pending; recovery clients0, recovery service users0, enabled CAC app users0.
  Private master admin remains separate; do not create an unrequested privileged
  business account or bypass OTP just to claim an authenticated public E2E result.
- Live build reached frontend after compiling backend, including the new nonroot
  PostgreSQL integration-test builder. Actual image scan/promotion evidence follows.

## Actual deployment / migration / browser results

- Normal automatic controller records DELIVERY_HEALTHY d60c7bb at15:58:51UTC.
  current.json now contains that exact accepted main (previous74565e6). All8
  complete image scans wrote success evidence before promotion;12 containers healthy.
- Read-only metadata confirms successful Flyway version1; all8 tables including
  history/audit/outbox owned by svc_equipment. Business equipment rows0; no fixture
  data was inserted by verification. No agent-issued DDL/repair/seed occurred:
  this migration was the accepted application's normal startup action.
- Ran both external Python probes after promotion: valid normal-trust HTTPS,
  application and assets200, HTTP308, fresh12up, expected public API401/raw404,
  thirteen tested internal ports unreachable; public OIDC discovery/certs/PKCE
  login page/static assets and forged-header/negative-path checks pass.
- In-app browser opened the actual public root in background. New equipment UI
  rendered; anonymous check-sso settled normally to Se connecter with no identity
  configuration error. Clicked that button and observed the real cac login form,
  dedicated Azure client, same HTTPS origin, public callback and PKCE S256.
  No credential entered, form submitted, OTP read, account provisioned or browser
  security interstitial bypassed. Browser verification completed; temporary tab
  remains subject to normal turn cleanup, not claimed explicitly closed here.
- CAC enabled users0 remains independently confirmed; no recovery client or
  orphan recovery service user remains. Therefore actual authenticated public
  CRUD/RBAC/refresh/logout was NOT performed. Existing master administrator is
  not a CAC application user; provision actual users/roles/poles as a separate
  authorized access-setup task, then complete business acceptance. Do not report
  full functional/production readiness from this successful deployment alone.
- Started existing backup/isolated restore service after V1 migration so its new
  table/ownership inventory can be recovered. Await actual result below.

## Final outcome / limitations / next steps

- Live equipment image reports apt/libapt2.4.15ubuntu0.1: prior APT patch is now
  delivered, not merely source-ready. Anonymous real equipment API returns401.
- Post-migration backup20261105T160151Z-4f8cc29e passes isolated restore for cac,
  keycloak and postgres, including new table/ownership inventory, OTP and service
  isolation in14.02s. Temporary restore container removed. Existing seven-set
  retention removed its oldest verified20261015T203354Z-db58729a set; no blanket
  filesystem cleanup or live restore. Delivery later reports UNCHANGED d60c7bb.
- SCRUM-80 remains In Review; factual merge/deployment/migration/browser/backup
  evidence and missing-app-user boundary added as a Jira comment. No story status
  or assignment changed, and no further source change/PR/branch rewrite needed.
- Both merges, branch contents, automatic CI/CD, V1 and anonymous public interface
  are verified successful. Next authorize/provision actual CAC application users
  with appropriate roles/poles, then test authenticated equipment CRUD, scoped
  permissions/price masking, URL history, token refresh and logout. No unauthorized
  app accounts, impersonated JWT, OTP-secret access or synthetic live equipment
  inserted to hide this limitation. Other domains remain their own feature work.
- Only this new journal and previous task's pre-existing dirty notes remain in
  the main workspace; ignored review/probe artifacts retained. No new paid cloud
  resources or security-policy exception. Existing runtime, backup and storage
  charges apply. `git diff --check` validates final journal changes.
