# Patch blocked backend runtime delivery and preserve team work

Date: 2026-11-04 (Africa/Casablanca).

## Authorization and baseline

Owner authorized preparing the container fix as a review PR and documenting this
incident, explicitly noting the friend's modifications. No owner merge or live
deployment authorized/performed by the assistant. Existing main-only review and
security gates remain. Previous diagnosis journals distinguish user screenshot
actions, actual remote checks and proposed commands.

At fetch, main had advanced again to
`151d2d1c690038c1d33a78009c414551d60dafde` (PR30 by Sultan-zd). Merged origin/main
into the existing authorized owner branch `lahsen` with a normal preserving
merge, not reset/rebase/force. Kept old uncommitted verification notes and all
developer work. No teammate branch update. The new main includes equipment demo,
URL/history/pagination/filter UI/tests/styles, proposed API contract, browser
check script and Sultan's documentation. Those feature files remain identical
to accepted main throughout this repair.

## Problem and confirmed evidence

Read-only VM checks in the preceding task established successful SSH after the
user's NSG screenshot update; timer polling and failed new-image scans/backoff;
recorded live main stillcc76e43; all12 containers healthy; persistent106GiB free.
The failed new api-gateway report identified High libbrotli1 CVE-2026-111497,
installed1.0.9-2build6, fixed1.0.9-2ubuntu0.1. See the versioned
[post-NSG diagnosis](2026-11-04-post-nsg-screenshot-connectivity.md) for paths,
timestamps and commands. No credentials logged. This is a container Ubuntu22.04
base package, not the host Ubuntu24.04 package or frontend code.

Reverified Ubuntu's official CVE record: Jammy fixed1.0.9-2ubuntu0.1. No blanket
dependency-major upgrade or Java/Node version change needed for this repair.

## Actual commands / changes and purposes

- Read AGENTS.md, current delivery/controller/tests/CI and reusable backend recipe.
- `git status --short`, `git fetch origin`, `git log`, `git show --stat`,
  `gh pr view 30 --json ...`: inspect changed main/team contribution and protect
  dirty work. `git merge origin/main --no-edit`: preserve histories.
- `git diff --quiet origin/main -- frontend docs/SULTAN-SCRUM-75-78.md
  docs/contracts/equipment-search.md build-config/frontend-browser-check.cjs`:
  exit0, feature files unchanged by patch.
- apply_patch edits both backend Dockerfiles: same immutable Java21 runtime
  digest, named `runtime-base`, apt upgrade only existing libssl3/libbrotli1,
  fail-closed dpkg fixed minimum versions, remove apt indexes, retain final
  non-root10001 user and runtime policy. No unsigned repository/download bypass.
  Delivery RUN text changes invalidate former cached libssl-only layer; existing
  Docker images need rebuilding, not just restarting.
- CI Backend quality adds Docker build of the actual delivery runtime-base stage
  and pinned Trivy image scan HIGH,CRITICAL/exit1/ignore-unfixedfalse; uploads
  backend-base-trivy.json. Existing Maven/JAR/changed-coverage and all VM image
  scans remain. No changed check names, new Actions workflow, SSH secret, generic
  privileged VM runner or weakened required gate.
- Add3 offline runtime tests checking immutable Java21/non-root recipes, exact
  patch parity/minimum-version guards and actual CI build/scan settings.
- Update delivery runbook/root README/build-config coverage description; add
  delivery/team checkpoint with author's reported feature validation separated
  from this repair's results. Version earlier October17 follow-up notes and
  November4 diagnosis journals at the owner's documentation request.
- `gh` push/PR commands and final CI result follow in submission checkpoint below.
  Never stage private `.tools`, `.env`, key/token, target/node_modules or caches.

## Validation actually executed

- `py -3 -B -m unittest discover -s infra/delivery -p 'test_*.py'`:22 pass.
- `py -3 -B -m unittest discover -s build-config -p 'test_*.py'`:62 pass.
- `py -3 -B -m unittest discover -s infra/edge -p 'test_*.py'`:11 pass.
- `py -3 -B -m unittest discover -s infra/local -p 'test_*.py'`:23 total,
  4 platform-specific skips,19 executed pass. Skips not counted as executed tests.
- `git diff --check`: passed before submission.
- `docker version --format ...`: local Linux engine unavailable (missing Docker
  Desktop Linux named pipe). No local Docker build/scan or laptop full stack
  success claimed; did not start/change Docker Desktop settings.
- Attempted local PyYAML syntax check: module unavailable, not a validation pass;
  no global package installed to hide it. GitHub workflow parse/execution and
  exact-head real Linux base build/scan must supply corresponding evidence.
- Friend's journals report Linux frontend verification but browser tooling
  missing libraries. This task preserves those limits, not a fresh full feature,
  responsive/accessibility, backend/API or penetration review.

## Submission checkpoint / acceptance boundary

Committed source69df827be786c4c4d9d81554cd3b3969382b9ecf and pushed non-force to
lahsen; owner-authorized protected personal-ref bypass notice observed, no rule
edit/main push. Created/attached [PR32](https://github.com/LahsenAitOiahmane/LabSphere/pull/32).
Jira SCRUM-79 comment10137 records diagnosis, source/PR and pending acceptance;
existing historical Done state unchanged. Initial exact-source push CI41907470633
and PR CI41907482036 run; metadata41907482268 passes, CodeQL41907482113 skips.
Frontend/Secret checks pass at initial readback; backend/platform pending. GitHub
parsed and launched the updated workflow, superseding the unavailable local
PyYAML check for actual syntax/execution evidence. No early all-green claim.

Final submission/CI notes appended after this commit remain local until the next
reviewed documentation delivery; the incident/fix record itself is in PR32.

### Final exact-source validation

Push CI41907470633 and PR CI41907482036 both completed SUCCESS on69df827, each
with all four required jobs. Jira linkage41907482268 passes; CodeQL41907482113
skipped, not a passing security scan. PR32 remains OPEN/MERGEABLE on this exact
head awaiting owner alone; no assistant merge, main push or deployment.

`gh run view ... --job126845913112 --log` readback confirms actual Linux build
downloaded/installed libbrotli1=1.0.9-2ubuntu0.1 over1.0.9-2build6, dpkg assertions
passed and new High/Critical runtime-base scan succeeded without ignoring unfixed
findings. Packaged JARs, backend quality/coverage, frontend test/build/audit,
platform and source-security gates pass. Full final eight-image VM scans/live
rollout still await owner-accepted main; common-base scan is not deployment proof.

PowerShell relative-link check validated69 links across root README, delivery
runbook, team report and this journal. Feature-file diff against accepted main
still exit0. Final `git diff --check` clean. Final Jira79 follow-up records exact
CI/base proof and acceptance boundary; no story/assignee/sprint transition.

CI annotation: upstream actions/cache uses a Node20 declaration forced onto
Node24 by GitHub; jobs passed. No unrelated Action/runtime major upgrade included.

Pending at initial journal creation: commit/push PR on lahsen, exact-head CI,
owner acceptance, exact-main CI and normal VM rollout. Record actual source PR
and completed checks after they exist; never call the new main live from a PR
test. Historical SCRUM-79 Done is not evidence this corrective patch is deployed;
add scoped current incident/review evidence without fabricating acceptance.

The installed fixed controller is not modified, so no operator controller
installation is needed by this patch. On accepted main it already reads the
delivery Dockerfile from the exact approved source archive. No manual VM file
copy, timer restart, retry-marker deletion or live image promotion performed.

## Cost / rollback / next steps

No new Azure resource/role/licence/paid service or cloud credential. Existing
GitHub CI runtime/downloads and VM/storage charges continue. Extra base scan uses
current hosted CI allowance; runtime patch downloads consume ordinary bandwidth.
Developer branches are not reset while feature work is active. No data deleted.

Owner review/merge only after checks. Then verify exact-main CI, normal timer
DELIVERY_HEALTHY/current.json SHA, all eight image scans, public assets and health,
and demo behavior. If other full-image findings appear, fix/review them rather
than weakening gates. Source rollback via reviewed revert; do not reintroduce
known-vulnerable base merely to make deployment proceed. Keep previous runtime
and dependency data intact until a verified candidate succeeds.

NSG screenshot showed global SourceAny SSH; authorized administrator-IP/private
access restriction remains a separate operator action, not silently applied here.
SSH/network prior cause not proven; latest SSH success supersedes old timeout.
VM23:00 Morocco shutdown and routine credential/cert/patch/backup operations remain.

Sources:
- https://ubuntu.com/security/CVE-2026-111497
- https://github.com/LahsenAitOiahmane/LabSphere/pull/30
- [Delivery/team checkpoint](../reports/2026-11-04-delivery-and-team-changes.md)
