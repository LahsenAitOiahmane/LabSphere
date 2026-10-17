# Verify owner merge of PR22 and automatic main deployment

Date: 2026-10-17, Africa/Casablanca (client date).

## Request / user-reported execution

Owner says "check i merged it". Independently verify GitHub merge, exact-main CI,
automatic VM convergence and public preview. Check-only request: no merge,
branch synchronization, external report edit or issue transition authorized here.
Earlier broad implementation request is not treated as permission to overwrite
new developer work during a status check.

## Actual commands and purpose

- `Get-Content AGENTS.md`, `git status --short`: follow journal rules and preserve
  two existing untracked audit journals from16/17 October.
- `gh pr view22 --repo LahsenAitOiahmane/LabSphere --json state,mergedAt,mergeCommit,headRefOid,url`:
  confirm real merge rather than pre-merge green checks.
- `gh api repos/LahsenAitOiahmane/LabSphere/commits/main --jq .sha`:
  accepted current main SHA.
- Initial `gh run list --branch main --limit5` returned only Dependabot dynamic
  runs. These are not main-push CI evidence, so narrowed with `--workflow ci.yml
  --branch main --event push --limit3` and equivalent codeql.yml query.
- `gh run view38985048607` JSON SHA/status/conclusion/jobs: verify exact main's
  four required CI jobs, not the PR branch or unrelated bot workflow.
- `python -B infra/edge/check_public.py`: noncredentialed external GET probes for
  interface/assets, API denial and private diagnostic/admin boundaries.
- Pinned BatchMode/IdentitiesOnly/StrictHostKeyChecking SSH with10s connect timeout
  and existing Downloads PEM path: read Nginx/delivery timer active state, delivery
  Result/exit/state, nonsecret current.json, Docker names/status, last8 normal
  delivery journal lines. No secrets/key contents read or logged.
- Python script passed to remote `sudo -n python3 -` via stdin: assert current SHA
  equals96f74ce; all8 running healthy containers' image IDs/revision labels match
  deployment record/main; corresponding per-image scan summaries match image IDs
  and passed=true; published raw bindings only127.0.0.1; seven backend readiness
  GETs200/UP. No script/file/container/deployment created by verification.
- `gh api repos/.../compare/main...<branch>` for sultan/mohamed/anas, selecting
  ahead/behind only: identify current handoff gap without updating a ref.
- apply_patch: create this new local journal; whitespace validation follows.

## Verified outcome

PR22 https://github.com/LahsenAitOiahmane/LabSphere/pull/22 is MERGED.
Merge timestamp from GitHub:2026-10-17T00:09:29Z (UTC explicitly, no local offset
inferred). Merge commit/current accepted main:
`96f74ce984d7e80faedc436e04f21f3b36bc33e4`.

Exact-main push CI38985048607 SUCCESS; Backend quality, Frontend quality,
Platform safety and Secret scan all succeed. CodeQL38985048620 SKIPPED, not
treated as a successful security scan.

VM current.json SHA is exact new main above; previous_sha eeaf5c6. All8 images,
revision labels and scan summaries match. All8 apps and4 dependencies healthy.
Nginx and delivery timer active; last delivery Result=success/exit0, inactive/dead
is normal for a completed oneshot. Recent naturally scheduled polls return
DELIVERY_UNCHANGED96f74ce. The assistant did not manually build/deploy/restart.

Public frontend/200, two JS/CSS assets200, unauthenticated API401, actuator/admin/
realms/Swagger/api-docs404. Backend readiness200/UP for all7. Raw endpoints remain
loopback-only. This verifies accepted-main build/run plus HTTP preview, not
HTTPS, OIDC end-user flow, domain feature completeness or production availability.

Developer refs compared with NEW main:

| Branch | Ahead | Behind |
| --- | --- | --- |
| sultan | 0 | 1 |
| mohamed | 0 | 1 |
| anas | 2 | 1 |

Anas history needs preservation. No branch update, force/reset or working-tree
merge performed. Previous synchronization was correct against previous main;
the newly accepted PR changes need a new normal synchronization if requested.

## Changes / cost / recovery

Only this local Markdown journal added; earlier untracked journals untouched.
No external writes, Jira/Confluence changes, source edits, commits/pushes, NSG/
firewall/role/key changes, resources or VM state changes. No paid service added;
read-only probes use ordinary existing resource/API capacity, cost unmeasured.
Existing VM/disks/IP billing and auto-shutdown policy unchanged. No mutation to
roll back and no temporary infrastructure to clean up.

## Next steps

Report merge/deployment success. Normally merge accepted main into each developer
branch while preserving commits/local work; do not reset them. Refresh dated
Jira/Confluence snapshots as a separate authorized update when requested. HTTPS/
OIDC, Terraform113, budget118, SSH119, off-VM recovery and feature work remain
outside this merge-verification completion claim.
