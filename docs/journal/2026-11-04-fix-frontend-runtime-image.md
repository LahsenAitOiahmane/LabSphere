# Fix frontend runtime image security and pre-merge validation

Date: 2026-11-04 (Africa/Casablanca).

## Request / scope / actual baseline

Owner reports merging PR33 and authorizes fixing the frontend container blocker.
GitHub independently confirms PR33 MERGED21:32:49UTC as
85f4d163440d3333da49c70c814b60741693d9c1. This accepted source includes the
reviewed CodeQL removal and three maintenance updates; preserve all of it.
PR31 remains separate unaccepted developer feature work; do not edit/merge that
branch or adopt its operator/auth changes. Prepare a review PR, not an agent main
merge/deployment. Explicit prior one-time Dependabot merge authorization does
not apply to this owner-authored runtime repair.

## Diagnosis and actual commands

- Read AGENTS.md, `git status --short`, fetch/main log, PR33 merge API metadata;
  preserve preexisting local final notes in the previous release-batch journal.
- `git merge origin/main --no-edit`: normal preserving merge on lahsen; no reset,
  force push or developer-ref write. Main85f4d1 is the accepted baseline.
- Read frontend Dockerfile/nginx.conf, CI, delivery image build loop, regression
  tests and TLS fixture parser. Controller uses the accepted source frontend
  Dockerfile and does not need replacement for this image-only repair.
- Read-only bounded strict SSH with existing PEM path: select only vulnerability
  fields from the known failed frontend scan report under target15d526d, image
  6e3b25f78849a8d5e0918daff6173ef23f60158a8cacfcbcb910a51975f064f5.
  No secrets read, candidate builds triggered or running containers changed.
- First nested grep quoting attempt failed (Trailing backslash); repeated with
  simple field-name pattern. Full inspected result is8 findings/five packages:

| Package | Installed | Minimum fixed target | Scanner evidence |
| --- | --- | --- | --- |
| brotli-libs | 1.2.0-r1 | 1.2.1-r0 | CVE-2026-111497, Critical |
| curl | 8.22.0-r0 | 8.23.0-r0 | CVE-2026-92392, High |
| libcurl | 8.22.0-r0 | 8.23.0-r0 | CVE-2026-92392, High |
| libexpat | 2.8.5-r0 | 2.10.0-r0 | CVE-2026-113351/117610/118370/77214, High |
| libx11 | 1.8.13-r0 | 1.8.14-r0 | CVE-2026-88806, High |

- Official Alpine v3.24 package pages independently show Expat2.10.0-r0 and
  libx11 1.8.14-r0. Package-browser requests for Brotli/curl/libcurl were unavailable
  through web retrieval, not proof of package absence. Real signed APK solver/
  image build and complete scan in CI must validate all actual installed packages.
- `docker version --format ...`: local Docker Desktop Linux engine unavailable;
  no native Docker success fabricated and no workstation engine/settings started.

## Changes / reasons

1. frontend/Dockerfile: keep immutable Node24 builder and Nginx/Alpine digest;
   named runtime stage adds apk add --no-cache --upgrade with explicit minimum
   fixed package constraints above. This invalidates old runtime layers and uses
   current signed existing repositories; no edge/untrusted source or blanket
   major-runtime migration. Later compatible signed versions allowed; actual
   image scans are still necessary. Non-root101,8080, config/CSP/entrypoint unchanged.
2. Frontend quality: complete final image build, real non-root read-only Nginx
   syntax check and isolated runtime/HTML/JS/CSS check, then full-image pinned
   Trivy v0.76.0 scan, High/Critical exit1/ignore-unfixedfalse and package inventory.
   Report absolute output path avoids runner/composite working-directory ambiguity;
   seven-day frontend-image-security artifact retains evidence. Existing npm
   checks/audit, backend scans, Semgrep/Gitleaks and four required jobs remain.
3. New bash smoke helper creates only its own disposable container, validates its
   full64-hex ID before cleanup, uses networknone/UID101/no caps/no privileges/
   read-only root/bounded tmpfs, no published port or host/secret mounts. Bounded
   internal curl validates health response and built JS/CSS assets from the HTML;
   trap removes only that created container. No application-data volume involved.
4. Four offline regression tests guard runtime-stage placement/pinned versions/
   fixed minima, unweakened complete-image CI scan/report, hardened syntax and
   HTTP-smoke boundaries. Update runbook/README and preserve previous journal notes.

## Validation / actual results before submission

- Delivery suite26 tests pass, including4 new frontend-image policy tests.
- Build-policy suite64 tests pass. `git diff --check` clean before submission.
- Real image build/APK install, Nginx syntax/HTTP/assets and image scan require
  Linux CI because local engine is off. Do not confuse recipe-string unit tests
  with proof of installed package versions or serving image.
- No new frontend application/type/style change or friend's test modification.
  Existing current-main source and deployed old release remain separate evidence.
- Submission source/PR and exact-head real CI result follow when available.

## Acceptance, recovery and next steps

### Submission checkpoint

Committedff33dd46aec2ab6aa8a56687f1185a7b877f9946, non-force owner lahsen push,
created/attached [PR34](https://github.com/LahsenAitOiahmane/LabSphere/pull/34).
Owner-authorized personal-ref bypass notice reflects existing branch rule, not a
protection edit/main push. Metadata41918951418 passes; PR CI41918951616 and push
CI41918939067 initially running. Jira79 comment10153 records repair/pending checks.
No CodeQL workflow restored. Git Bash -n validates new helper; final offline
delivery26 tests pass. Diff against accepted main confirms no UI source/package/
backend/controller or parent-POM change. Runtime package installation/image/scan
still requires actual successful Linux CI, not inferred at this checkpoint.

Post-submission final evidence appended locally until a next reviewed docs change;
incident/fix/runbook source is versioned in PR34. Do not restart CI endlessly just
to put the latest run identifiers inside their own source commit.

### Verified Linux frontend image evidence

PR CI41918951616 Frontend quality completed successfully on ff33dd4. Retrieved
its completed job126886017306 log through `gh api .../actions/jobs/.../logs`
and downloaded `frontend-image-security` with `gh run download` into ignored
`.tools/frontend-image-ci-41918951616` to inspect actual scanner JSON. These are
executed evidence retrieval commands, not a local image build or VM deployment.

- Actual APK solver installed brotli-libs1.2.1-r0, curl/libcurl8.23.0-r0,
  libexpat2.10.0-r0 and libx111.8.14-r0; signed-repository resolution succeeded.
- Hardened Nginx configuration test passed. Private HTTP/assets smoke emitted
  `FRONTEND_PRIVATE_RUNTIME_AND_ASSETS_OK`.
- Actual complete image report identifies `labsphere/frontend:ci`, Alpine3.24.2,
  all five repaired package versions above and **zero High/Critical findings**
  at this scan. This is time-specific evidence, not a permanent vulnerability claim.
- Platform safety and Secret scan also succeeded; backend runtime scan was still
  running when frontend evidence was collected. Final aggregate follows below.

### Final exact-source checks

`gh pr checks 34` and `gh run view` confirm all four required jobs (Backend
quality, Frontend quality, Platform safety, Secret scan) passed on both PR
run41918951616 and push run41918939067 for ff33dd46aec2ab6aa8a56687f1185a7b877f9946.
Jira linkage41918951418 also passes. `git diff --check` remains clean. PR34 is
open/mergeable; owner acceptance remains pending. Updated SCRUM-79 with the exact
source, successful runs, package inventory, scan and smoke evidence, plus clear
pending merge/deployment boundaries. No live rollout was performed or asserted.

Owner reviews/accepts only after exact-source checks pass. Successful exact-main
push CI then qualifies the unchanged normal VM controller to build/scan all8
images, health-promote and record exact SHA. Verify public assets and user-visible
interface/health afterward. Future other image findings remain blockers; no scan
exceptions, marker deletion or manual personal-branch deployment. PR31's
conflicts/public identity/DB controller and URL fixes remain outside this repair.

No live VM service restart, deployment or root controller install performed here.
No new Azure resource/licence/role/port, GitHub secret or paid service. Existing
CI/image downloads/build minutes and VM/storage/IP billing continue. Current
development23:00 Morocco shutdown remains; real production uptime/security/
backup acceptance is not supplied by this patch.

Only disposable CI containers are removed by the new helper, with no persistent
data; rerunning CI recreates them. No local/VM material data deleted. Normal source
rollback is a reviewed change/revert through gates; do not restore known-vulnerable
runtime simply to bypass a failed rollout. Keep dependency data/previous release
intact until candidate success. No broad Docker prune or volume cleanup.

Sources:
- https://pkgs.alpinelinux.org/package/v3.24/main/x86_64/libexpat
- https://pkgs.alpinelinux.org/package/v3.24/main/x86_64/libx11
- [Prior confirmed VM scan checkpoint](2026-11-04-pr31-review-and-codeql-removal.md)
