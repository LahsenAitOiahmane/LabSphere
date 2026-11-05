# Review updated equipment PR31

Date: 2026-11-05, Africa/Casablanca.

## Request / scope

User asked to check the friend's updated PR. Review exact head
`6f517d276afdfd51a52a789e9197658ec86b8849` against previous reviewed head
`bb5e2065e63c2c3509eee74d7102b3beb0573b82` and current accepted main
`9892d19e044196737d640aa520fbbb07303b8bf2`. No merge, PR approval/comment,
developer branch edit or privileged VM installation authorized by this review.

## Executed commands and purpose

- Read AGENTS.md and git status; preserved earlier dirty/untracked journals.
- `gh pr view 31 --json ...`, `gh api .../pulls/31`: retrieve exact source,
  title/body and current checks. PR open, mergeable, source6f517d2; main9892d19.
- `gh pr diff 31 --stat` is unsupported by installed gh; used git diff --stat
  and gh pr diff --name-only instead, without modifying the PR.
- `git fetch origin pull/31/head` then detached `git worktree add` into ignored
  `.tools/review-pr31-6f517d2`: isolate review/tests from user branch and previous
  ignored review worktree. Normal fetch only; no reset/force push.
- Read incremental auth/register/Nginx/tests diff and deployment handoff guide.
- Retrieved failed metadata run41951685120 logs and successful41951780607 log;
  failure is generic metadata validation, not one of four code quality jobs.
- Started fresh local npm ci --ignore-scripts and Python delivery/build-policy
  suites in the detached worktree. Results follow when completed.

## Preliminary evidence / proposed checks

Both push CI41951679362 and PR CI41951685119 pass all four code quality jobs.
Metadata41951780607 passes actual Jira keys; older41951685120 attempt2 fails,
despite current valid-looking title. Distinguish old event rerun from current PR
metadata; do not hide or bypass a failed check. No source test or Azure E2E result
is inferred from the author's PR description. Public runtime config ships empty
and installed-controller/identity configuration remain explicit prerequisites.

## Changes, cost, recovery and next steps

Only local review artifacts/journal at creation. Existing VM/credentials/networks
unchanged; no new cloud service or cost. npm test dependencies consume local
disk/network only. Retain ignored review checkout/evidence; no broad cleanup or
deletion. Complete exact-source review/tests, report resolved findings and any
remaining acceptance prerequisites. Owner retains sole merge decision.

## Final results

- Current main ancestry and identical baseline workflows/frontend Dockerfile/
  reusable backend Dockerfile verified by git. GitHub MERGEABLE, still BLOCKED
  by acceptance/protection requirements; no new code conflict asserted.
- npm ci succeeded;13 moderate audit findings, no dependency files modified.
  Fresh frontend suite41 tests/8files pass; configured instrumented coverage
  100% lines/96.30% branches. Typecheck and production build pass; rg finds no
  localhost:8081 in actual dist. Empty auth-config.json confirmed as disclosed.
- Python28 delivery and64 build-policy tests pass. Hosted frontend log confirms
  41 tests and hardened HTTP/assets smoke. Exact-head push and PR CI all pass.
- Live REST PR metadata validated with repository validator returns current
  four keys. Old attempt2 failure remains; successful edited-event metadata run
  also exists. Old snapshot explanation is an inference, not proven original
  event evidence. Fresh metadata event should pass before acceptance.
- Docker Desktop Linux engine is unavailable, so no fresh full backend image
  build/public-browser/migration check performed. Author's local E2E evidence
  remains author-reported. No public Azure login configuration installed here.
- Read SCRUM-77, already Done; did not alter status/assignee. Added review
  comment10156 with exact-source results, remaining platform prerequisites and
  no deployment/acceptance claim, under the user's continuing Jira journaling
  instruction. No teammate message or PR review/comment/approval posted.
- Created docs/reviews/2026-11-05-pr31-followup-review.md. Two attempted journal
  append patches had wrong context and failed without changing files; reread
  actual tail and appended here. `gh pr diff --stat` unsupported as noted above.

Outcome: requested incremental source fixes verified; coordinate public OIDC,
runtime JSON, reviewed installed-controller DB/gateway configuration and backup/
migration validation before owner merge and subsequent real public acceptance.
Do not make the developer invent private deployment settings or bypass metadata.
No further tracked source changes or automatic merge executed in this review.
