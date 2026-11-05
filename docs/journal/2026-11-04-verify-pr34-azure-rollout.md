# Verify owner-merged PR34 and automatic Azure rollout

Date: 2026-11-04, Africa/Casablanca. Follow-up to the frontend runtime image fix.

## Authorization and baseline

- User reported merging PR34. Independently verified with `gh pr view 34`:
  MERGED at 2026-11-04T21:51:38Z, main commit
  `9892d19e044196737d640aa520fbbb07303b8bf2`.
- Existing dirty final evidence in the previous frontend repair journal is
  preserved. No source reset, force push or personal branch deployment.

## Executed checks and purpose

- Read AGENTS.md and `git status --short` for working rules and user changes.
- `gh pr view 34 --json ...` and `gh run list --branch main ...`: verify owner
  merge and locate exact-main push CI41919987824, initially in progress.
- Read infra/delivery/README.md and searched delivery.py for state/timer paths:
  understand normal exact-main, CI, full-image scan and health promotion gates.
- SSH with existing private key, batch mode and strict host verification: checked
  time, delivery unit activity and persistent disk free space. SSH succeeded;
  timer active, service activating; disk103GiB free. A read of a guessed
  `/var/lib/labsphere-delivery` path failed (absent); actual documented state is
  `/srv/labsphere/delivery`. No directory or configuration was changed.
- Retrieved connected Atlassian resource identity for later Jira evidence update.

## Changes, cost and safety

This task initially performs read-only verification and creates this journal.
No Azure resource, ingress, identity, credential, shutdown schedule or installed
controller change. Normal CI/build minutes and existing VM/storage billing apply;
no new paid service. Never print keys, tokens, environments or dependency secrets.

## Validation and follow-up

Exact-main CI and automatic rollout are pending at journal creation. Append real
results below; CI success alone does not establish a deployed release. Verify
current.json, application health, served assets, HTTPS and package scan evidence.
Existing23:00 Morocco shutdown is retained. If it interrupts verification, report
the boundary accurately and resume after the VM is available.

### Initial public/runtime evidence

- Documented state read with `sudo cat /srv/labsphere/delivery/current.json`:
  still prior accepted release `cc76e438b37ce2076899ba3b142b8fe2db8dfc64`.
- `journalctl -u labsphere-delivery.service -n ...` confirms normal
  `DELIVERY_WAITING_FOR_MAIN_CI 9892d19e044196737d640aa520fbbb07303b8bf2`.
  Previous85f scan/backoff is a distinct SHA; no retry marker manipulation.
- `curl.exe` with normal trust: HTTPS root200, HTTP308 to HTTPS. An exploratory
  `/api/platform/health` returned401; this is not the documented public health
  endpoint. Read the edge check source and used `/health/status` instead.
- Executed `py -3 -B infra/edge/check_public.py`: passed. Public application
  and two built assets200; HTTP308; fresh sanitized health lists all12 services
  up. Unauthenticated API401; raw Actuator/admin/realm/Swagger routes404;
  TCP5432,5672,6379,8080-8088,15672 unreachable externally. These findings refer
  to the prior healthy release, not proof the newly merged source is deployed.
- Intermediate exact-main CI: frontend, platform and secret jobs pass; backend
  still running. No manual workflow or controller trigger performed.

### Exact-main CI completed

Run41919987824 completed successfully for merged main
`9892d19e044196737d640aa520fbbb07303b8bf2`: Backend quality, Frontend quality,
Platform safety and Secret scan all pass. At21:57UTC the VM had last polled at
21:56:31UTC before CI completed; normal next poll is pending. Observing it without
a manual service trigger preserves evidence of the requested automatic flow.

### Automatic build observed

At21:58:49UTC the normal timer started the service without an operator trigger.
Read-only journal/list/tail checks confirm the exact merged-SHA directory now
contains source/source.tar, last-attempt and build.log. The real Maven build was
running at21:59UTC. This proves automatic selection/build start after main CI,
not successful scan/promotion yet. Previous release remains the recorded current
release at this checkpoint. Scheduled shutdown at23:00 Morocco may interrupt it.

### Successful automatic rollout and final validation

- The VM remained accessible after22:00UTC; shutdown did not interrupt this
  observed run. Its current Azure schedule configuration was not independently
  queried or changed; earlier schedule notes are historical/user-reported.
- Normal controller recorded `DELIVERY_HEALTHY
  9892d19e044196737d640aa520fbbb07303b8bf2` at22:02:45UTC. The service finished
  successfully, with no manual workflow/service trigger or backoff bypass.
- Read `*-scan.json` summaries only under this exact candidate directory: eight
  complete application images each passed the pinned Trivy0.76.0 High/Critical
  gate. No image scan exception was added.
- `current.json` now identifies the exact merged main SHA, preserving previous
  `cc76e438b37ce2076899ba3b142b8fe2db8dfc64` as previous_sha. All twelve
  `docker ps` statuses are healthy after rollout. Frontend running image ID
  `sha256:49453c1de0315da7627e0b5dbe6b07b315fdc7627043546a831d91eae7f2eb30`
  matches the recorded release image.
- Read-only `docker exec ... apk list --installed ...` verifies actual running
  brotli-libs1.2.1-r0, curl/libcurl8.23.0-r0, libexpat2.10.0-r0, libx111.8.14-r0.
  Earlier `apk info -v` with explicit package names returned descriptions rather
  than versions; the list command supplies the version evidence.
- Reran `py -3 -B infra/edge/check_public.py` after promotion: passed. HTTPS
  application and two compiled assets200; HTTP308; fresh public health12up;
  API401; Actuator/admin/realm/Swagger404; all thirteen tested internal TCP ports
  remain externally unreachable. TLS uses normal trust and IP validation, no -k.
- Compared public HTTPS HTML SHA256 (Python urllib/hashlib) with VM loopback
  frontend HTML (`curl -fsS http://127.0.0.1:8088/ | sha256sum`): both
  `e4b7ffd0960d76a3db2d10e6fa048cd97ad7fefcf0b7f4fe9c6e5345977c4365`.
- Delivery timer still active, persistent disk102GiB free. `git diff --check`
  passes. SCRUM-79 updated with merge/CI, automatic start/success, image/package,
  HTTPS/private-boundary evidence and the separate feature PR31 limitation.

## Outcome and remaining boundaries

PR34 frontend runtime repair is automatically deployed and externally verified
on the development VM. No further manual GitHub deployment configuration was
needed. There are no source changes in this follow-up; only local journal notes.
Preserve both dirty journals for a subsequent reviewed documentation change.
Future accepted main commits follow the same exact-CI/build/scan/health process.
The separate unmerged PR31 feature review still requires its own fixes and owner
acceptance; this task does not establish business functionality or production SLA.

## Recovery and cleanup

No live data or configuration changed by these checks. Existing controller keeps
the prior healthy release if build/scan gates fail and handles failed application
promotion using its recorded prior release. Do not remove retry markers, weaken
scans, manually inject images or expose internal ports to obtain a success signal.
If a code repair is needed, prepare a reviewed change and preserve all evidence.
