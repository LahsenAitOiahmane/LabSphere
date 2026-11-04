# Review PR31 and remove unused conditional CodeQL

Date: 2026-11-04 (Africa/Casablanca).

## Request / authority boundaries

Owner requests a review of friend PR31 and feedback to send him, and explicitly
authorizes removal of the always-skipped CodeQL workflow in favor of the existing
approved Semgrep gate. Owner says he is accepting our PR32; GitHub readback confirms
it already merged. Review31 does not authorize editing his code, approving,
commenting on/merging his PR or changing issue status. Cleanup is a separate PR
for owner acceptance, never a direct main push.

## Actual commands and purpose

- Read AGENTS.md; `git status --short`: preserve local final CI notes in prior
  repair journal. `git fetch origin`, `gh pr view 31/32 --json ...`: exact source,
  accepted baseline, files, author, PR metadata and check evidence.
- PR32 merged20:41:45UTC as15d526d9819f68b6e507f6d61d537abd36cf4e7c. Normal
  `git merge origin/main --no-edit` integrates it on owner lahsen, preserving
  uncommitted final notes and source history. No teammate ref changed.
- Attach PR31 to this chat for review. Read diffs/source at friend head
  bb5e2065e63c2c3509eee74d7102b3beb0573b82, not an assumed latest local source.
- `git worktree add --detach .tools/review-pr31-bb5e206 origin/sultan`: isolated,
  ignored review checkout. No force/reset or mutation of sultan. Tool/review
  source, node_modules/build/coverage remain excluded from submitted cleanup.
- Inspect Java gateway/domain/application/JDBC/web/SQL/tests, React auth/register/
  API/tests, Keycloak realm, Dockerfiles/controller/local demo and docs. Verify
  static suspected issues against surrounding authorization/validation; do not
  claim speculative SSRF/SQL injection without a reachable path.
- `git merge-tree --write-tree --name-only origin/main origin/sultan`: inspect
  integration without modifying worktree/ref. Conflicts: equipment-search contract,
  App.tsx and vite.config.ts. GitHub31 reports CONFLICTING/DIRTY independently.
- `gh run list --commit bb5e206...`: source-push CI41907090837 successful;
  no PR/Jira-linkage run returned for that exact head at inspection. PR title
  `Sultan` and untouched template lack valid Jira linkage/meaningful review body.
- Read-only SSH (existing PEM path, strict host check, batch mode, bounded connect):
  secret-file metadata only (0444/root:root), installed-controller grep for new
  DB/gateway parameters (no matches), safe delivery-journal tail. No credential
  contents, mutation or forced deployment. Installed controller still lacks
  PR31's new DB secret/upstream configuration; journal shows awaiting new-main CI.
- `npm ci --ignore-scripts` in isolated frontend:267 packages;13 moderate audit
  findings, no High/Critical finding reported by that install. No audit fix.
- npm typecheck/build succeed. Built bundle contains localhost8081 fallback.
- Original frontend suite with single-worker threads succeeds:33 tests,8 files,
  configured coverage100% lines/96.13% branches. Not full-product/browser proof.
- PR31 Python delivery suite21 and local equipment-demo suite3 pass.
- Add review-only URL restoration test to ignored checkout, run Vitest for that
  file only: deterministic assertion failure. Shared q=raman&page=2 produces
  API query q=''&page=1. No probe added to friend's branch/cleanup source.
- Fetch accessible Atlassian resource then read known SCRUM-78 criteria/status:
  URL/state coherence and pagination required; current Done status observed,
  unchanged. No new review issue/comment/status mutation inferred.
- Read live required status checks via GitHub API before removing optional
  workflow; ensure no CodeQL required gate silently left behind.
  Ruleset endpoint returned no required-check entries; separately queried legacy
  branch protection, which confirms strict=true and exactly Backend quality,
  Frontend quality, Platform safety and Secret scan, all Actions app15368. CodeQL
  is not required. No protection payload changed. Exact-main PR32 push CI
  41909040457 independently reads success; not a live deployment claim.

## Findings / reporting

[Versioned PR31 review](../reviews/2026-11-04-pr31-equipment-review.md) includes
exact commit/file links, severity/impact, repro and copyable French feedback.
One substantial equipment domain plus gateway/frontend, not two new complete
business microservices. Positive review: parameterized scoped queries,
transactions/idempotency, optimistic locking, audit/outbox, JWT validation/PKCE
and real PostgreSQL/signed HTTP tests. No exhaustive security/feature acceptance.

Hold Azure acceptance pending public OIDC config (bundle targets visitor localhost,
no Docker build/runtime override, localhost-only realm callbacks/current edge),
reviewed operator adoption of new datasource/secret/gateway controller settings,
and live-register URL state correction. Operator prerequisite is acknowledged in
friend README, not misrepresented as a hidden coding defect. Resolve3 current
merge conflicts and fill real PR/Jira metadata, then rerun current-main checks.
No API/auth bypass, demo seeding or public Keycloak admin exposure suggested.

## Authorized cleanup changes

- Delete only `.github/workflows/codeql.yml`, previously gated by
  vars.ENABLE_CODEQL=='true'. This was disabled configuration, not evidence that
  CodeQL cannot analyze this language stack or Semgrep is universally equivalent.
- Retain exact CI four jobs, Semgrep CE test/scan, Gitleaks, Trivy dependency/JAR/
  patched OS base and full VM image scans, npm audit and PR metadata workflow.
- README inventory/tree/pipeline section now2 Actions workflows +1 separate VM
  delivery pipeline. Security policy records owner decision; dated historical
  journals/reports retain truthful skipped-run history rather than rewriting it.
  GitHub historical runs/old Dependabot proposals are not deleted/merged here.
- Add2 offline security-workflow regression tests guarding active workflow set,
  unchanged four jobs and retained tools. Include previous repair's local final
  CI notes in this reviewed documentation delivery.

## Problems and resolutions / validation

- Initial new job-count test matched on.push as a job. Narrowed parsing to the
  jobs section; new tests pass, full64 build-policy tests pass. This was a local
  test implementation error, not an existing CI/security finding.
- First npm ci executed from review repo root rather than frontend: failed
  EUSAGE (no root lockfile). Repeated in frontend successfully. No lockfile
  generated/modified; isolated worktree status shows only the review probe.
- A guessed security class path was absent; enumerated actual paths and read
  PlatformSecurityConfiguration. Invalid PowerShell rg wildcard repeated with
  explicit known paths. No source changes caused by these inspection errors.
- Local cleanup build-policy64 and delivery22 tests pass; diff whitespace clean.
  Exact cleanup PR Linux CI/source SHA to be recorded after submission. No fresh
  local Maven/embedded PostgreSQL or real-Keycloak browser/a11y rerun claimed.

## Cost / recovery / next steps

### Submitted cleanup and additional read-only deployment evidence

Created/attached PR33 from382516d302060db652a15d7b7a96c3738e8a20b5, non-force
owner-branch push with authorized personal-ref bypass notice; no rule edit/main
push. Jira73 comment10139 records cleanup and review boundaries; no status change.
PR CI41911024543 and push41911013335 started; metadata41911024656 passes.

Read-only guest follow-up after accepted PR32: main15d526d CI41909040457 succeeds,
normal controller polls/builds and reaches a new failure at20:51UTC. Explicit target
release evidence inspection finds7 successful image-scan summaries, completed
frontend image export6e3b25f78849a8d5e0918daff6173ef23f60158a8cacfcbcb910a51975f064f5,
then frontend scan failure. Commands: bounded strict SSH, journalctl safe markers,
find exact release maxdepth1 filenames/mtime, tail build.log, grep VulnerabilityID
contexts in that exact frontend scan log, count only matching scan.json summaries.
No remote write, manual build/scan/deploy or retry marker manipulation.

Trivy reports frontend Alpine3.24.2 brotli-libs1.2.0-r1 (fixed1.2.1-r0),
curl/libcurl8.22.0-r0 (fixed8.23.0-r0), libexpat2.8.5-r0 (fixed2.10.0-r0), with
CVE-2026-111497/92392/113351/117610/118370 among the inspected output. These are
scanner observations, not an independent complete advisory or live exploit audit.
PR32's backend patch is now evidenced on all7 actual backend images; full rollout
still fails closed on the frontend runtime and current.json remainscc76e43.
This shared-base issue is NOT attributed to PR31's application changes. Added
separate checkpoint to review; no unrequested frontend patch folded into cleanup.
Further patch/review is needed before claiming public deployment success.

Final documentation source isf42e6b176a986dafb916c7f0c64e37c6d3d0c63f in PR33;
CI41911433257 (PR) and41911424269 (push) pending at initial amended-head readback,
metadata41911433141 succeeds. No CodeQL analyze check generated on this cleanup
head. Jira79 comment10140 records the post-PR32 frontend image block; Jira73
cleanup evidence is10139. Review docs/README/security/journal57 relative links
validated. `git diff origin/main -- frontend backend infra/delivery ci.yml
pr-metadata.yml` (explicit full workflow paths in actual command) is empty:
cleanup does not change application/required-workflow/controller source. This
post-submission evidence stays local until the next reviewed docs delivery; no
endless CI restart just to record latest run IDs.

This new checkpoint is a documentation-only follow-up on the cleanup PR; record
its final source SHA/checks after publication. Do not call earlier run IDs proof
of an amended head or claim a currently pending job succeeded.

No new Azure service/licence/role, auth secret, generic privileged runner or cloud
configuration. Normal CI/downloads and existing VM/disk/IP billing continue.
Only explicitly requested workflow file removed; recoverable from Git history/
reviewed revert, not a deleted live resource. No data/volumes removed. Ignored
detached review checkout and one review probe retained locally for reproducibility;
normal cleanup can remove only that known temporary checkout later if desired.

Owner reviews separate cleanup PR; no self-approval or main merge. Friend merges
latest main into sultan normally, resolves conflicts preserving Brotli/CI changes,
corrects findings and resubmits for owner acceptance. No automatic reset of active
developer branches. PR32's successful source/merge is not asserted to be a live
new runtime until exact-main CD evidence is independently verified.
