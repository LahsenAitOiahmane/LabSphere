# Fix Docker state paths in hardened VM delivery

Date: 2026-10-16, Africa/Casablanca.

## Authorization / scope

User explicitly approved implementing the diagnosed Docker state-path fix and
verifying a full deployment. Keep service hardening/main CI/image gates intact.
Do not merge another PR into main or synchronize teammate branches here.

## Initial actual checks

Read AGENTS.md, installer/service/tests, delivery runbook and prior post-merge
diagnostic journal. Preserved the two existing untracked verification journals.
`git fetch origin`, then normal `git merge --no-edit origin/main` on lahsen
reconciled squash-merge ancestry without reset/rebase/force or content conflicts.
Main remains c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a. Fetch also revealed an
external update to anas; no teammate branch was modified by this assistant.

Existing pinned-key SSH confirms timer active/service inactive and root0700
controller/credential/state directories. No secret values read or displayed.

## Source/configuration changes

- Service Environment now explicitly directs DOCKER_CONFIG and BUILDX_CONFIG
  into /srv/labsphere/delivery/docker-config and its buildx child. ProtectHome,
  ProtectSystem, NoNewPrivileges, UMask and sole writable state path unchanged.
- Installer provisions matching private root0700 paths, rejects symlinks and
  unexpected existing directory types/owners, and uses the same non-secret
  environment for its Docker prerequisite check. No personal Docker credentials
  copied. Controller authentication code/token location unchanged.
- Added offline unit configuration regressions for bounded Docker/Buildx state,
  unchanged sandbox/entrypoint and installer policy. These static tests do not
  replace actual Linux/systemd acceptance.
- Runbook explains the boundary and bounded operator retry/backoff procedure.
  First multi-file patch had a README context mismatch; tool applied no files,
  verified with git diff before retrying the corrected atomic patch.

## Planned execution / validation — not yet completed

Run offline suite/shell syntax; transfer reviewed installer/unit/controller files
to a unique temporary VM directory. Stop only delivery timer and verify no active
delivery; install/verify units and private paths. Preserve original failed log and
exact release retry marker rather than deleting evidence. One deliberate retry
must run the fixed controller via systemd, using current main plus successful
main-push CI, then build/scan/health gates normally. No arbitrary candidate or
manual Compose substitution. Record actual results below before claiming success.

## Costs, recovery and next steps

No new Azure resource/SKU/role/public ingress or paid runner. Existing VM/disks/IP
continue billing; real source build/scans use CPU, network, disk and CI allowance.
Budget alerts are not a cap. Keep backups of the reviewed old unit/configuration;
stop timer before any recovery and do not touch dependency volumes or globally
prune Docker. A source correction PR is for owner review, not an automatic main
merge. Jira79 must stay incomplete until full accepted-main runtime proof.

## Actually executed installation and retry

- 19 offline tests pass locally and on VM Linux; bash syntax, local actionlint
  (ShellCheck/Pyflakes disabled), redacted delivery Gitleaks scan and diff check
  pass. Tests of unit/installer text are static; real systemd execution remains
  the required integration test.
- Transferred only non-secret reviewed files to unique
  /tmp/labsphere-docker-state-fix.aewI5s1I. Matching SHA256:
  installer71fb9c104bb9120f5916053ace1323a1dadc1c7712396c5af821e5f43435ce72;
  serviceee385389aac28f81f5560efba5acaa57e395edf85cc655a9bb00765e5e4e682d.
- Stopped only delivery timer, verified delivery inactive, ran reviewed installer
  with sudo. systemd-analyze verify succeeded; installed unit hash matched.
  Runtime show confirms ProtectHome=yes, ProtectSystem=strict,
  NoNewPrivileges=yes, same sole ReadWritePaths. Both new directories root0700.
  Existing cp no-clobber backup command emitted a portability warning but did
  not fail or overwrite backups; no general backup refactor introduced here.
- Reconfirmed current mainc653c81 with gh API. Validated exact release canonical
  path and regular/non-symlink marker/log, refused existing archive destinations,
  copied original build.log to build.log.before-docker-state-fix and moved only
  its retry marker to last-attempt.before-docker-state-fix. No evidence deleted,
  no blanket backoff removal. Preserved normal30-minute controller policy.
- Started the actual service with systemctl start --no-block and resumed the
  already-enabled timer. This is a deliberate operator retry, not a new main
  push or yet proof unattended polling completes. Existing main CI/source/image
  gates still run inside the installed controller. Runtime result pending.
- Jira79 comment10060 records cause/fix/19 tests and remains In Progress.
  No main merge or teammate branch push. Prior lahsen ancestry merge63c8b6c
  only reconciles already accepted main without resetting history.

## Real systemd build progress and installer guard

The fixed service is actually activating/start while its oneshot controller
builds/scans, not ActiveState=active. Source build from accepted main progressed
past the old /root/.docker failure and produced the first runtime image; Trivy
container is running. No root-home protection was disabled.

Review caught the prior installer's `is-active --quiet` guard did not explicitly
cover this oneshot starting/building state. Changed installer to permit only
inactive/failed/unknown states and refuse all other states (including activating,
reloading and deactivating). Extended offline installer-policy regression.
Updated installer SHA256:
cc3c812ad9163a990e1ee2c632244337b1c486d8133098707b402aef8d80e3bd.
This is a source/install-safety change, not a change to the running controller
or the accepted main application snapshot.

Live guard probe actually refused the installer while service was activating,
returned1 and preserved the installed unit hash.19 Linux tests passed afterward.

## Actual accepted-main deployment verification — passed

Actual hardened systemd service returned
`DELIVERY_HEALTHY c653c81fb6e38bfd1a3bb56c4b2b57daa1ef1d3a` at21:18:20
Africa/Casablanca (20:18:20Z), exit success. Timer enabled/active. This follows
the user's already accepted PR2/main push CI38958156343, authenticated main-only
fetch/export, source builds, all8 High/Critical image scans and real Compose
health wait. The one deliberate retry repaired an operator service configuration;
it did not bypass CI, substitute candidate images or alter the main SHA.

Read-only runtime verification checked the persisted current.json SHA, each
running container's exact configured image against that release record, its
org.opencontainers.image.revision label, and its corresponding scan pass summary.
All8 match the accepted main revision and are healthy, zero restarts/no OOM.
Every container is non-root/read-only/cap-dropALL with actual127.0.0.1 bindings.
Frontend root HTTP200. All7 backends return200/UP for health/liveness/readiness,
hide components/details, reject unauthenticated API requests with401, and emit12
valid runtime ECS JSON records apiece. No real user login/token proof is inferred.
Application containers are retained running, not disposable/manual substitutes.

The source fix must still be reviewed/merged by the owner so future installations
from main retain this configuration. Publishing on lahsen and creating a normal
PR does not authorize another main merge. A later unattended poll should report
DELIVERY_UNCHANGED for this same accepted revision; inspect that before handoff.

## Recurring poll and final source handoff

At21:20:36 Africa/Casablanca (20:20:36Z), a naturally scheduled timer run returned
DELIVERY_UNCHANGED for c653c81. No manual start of this follow-up poll. All8 app
and4 dependency containers remain healthy; no replacement/restart caused by the
unchanged poll. Approximately108GiB disk free and12GiB RAM available afterward.
These are snapshot observations, not a load/SLA or24/7 availability guarantee.

Actual root-private directory fixtures passed: creation root0700; refusal of a
symlink, foreign UID10001 directory and regular-file target, preserving each.
Used only a unique installer-guard-check directory under delivery state; removed
its disposable empty test file/link/directories, no user data. A subsequent
read-only journal command received a trailing CR from the PowerShell stdin pipe;
retried the journal read directly over SSH successfully. Installation, fixture
cleanup and runtime result were unaffected.

Updated the existing owner/team readiness report using status-report skill
guidance, scoped to today's post-merge operational evidence. Confluence
publication remains offered but requires the user's destination space; no page
silently created. Current source repair will be pushed only on lahsen and opened
as a normal SCRUM-79 PR for owner acceptance. Final source CI must pass; no
automatic merge, teammate synchronization or S0 completion claim.
