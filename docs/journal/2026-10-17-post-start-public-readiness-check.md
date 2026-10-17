# Post-start public readiness check

Date: 2026-10-17, Africa/Casablanca (client date).

## Request and user-reported execution

Owner reports: "it's up172.208.106.244" after the prior HTTP/SSH timeouts.
Starting/checking Azure power state is user-reported, not an assistant management-
plane operation. The actual cause of the earlier timeout remains unverified;
configured23:00 auto-shutdown is plausible but not established as root cause.

## Actual commands and purpose

- Read AGENTS.md; `git status --short`: preserve earlier untracked
  2026-10-16-final-edge-ci-and-availability-check.md. No stash/reset/checkout.
- `python -B infra/edge/check_public.py`: independent external GET checks, no
  credentials, confirming UI/assets and denied admin/diagnostic routes.
- `gh pr view22 --repo LahsenAitOiahmane/LabSphere` with state, merge time,
  merge commit, head/check rollup: verify source acceptance versus CI.
- `gh api repos/LahsenAitOiahmane/LabSphere/commits/main --jq .sha`: current
  accepted main, not an unmerged source branch.
- Pinned BatchMode/IdentitiesOnly/StrictHostKeyChecking SSH with10s connect timeout
  and existing Downloads PEM path (contents not accessed/logged): read Nginx and
  delivery timer is-enabled/is-active, delivery Result/exit/state, nonsecret
  current.json, Docker names/status and last8 delivery journal lines.
- Python verification script via remote `sudo -n python3 -` stdin (no file write):
  assert deployment SHA=current main; each of8 container immutable image IDs and
  revision labels matches it; healthy/running; published bindings only127.0.0.1;
  seven backend readiness GETs200/statusUP. No container env/secrets printed.
- Read complete status-report skill and references; complete updateConfluencePage
  format guide. Used the skill to keep renewed availability evidence distinct
  from source PR acceptance and future OIDC/TLS claims.
- Read Jira115 status: Done, externally transitioned; preserved it. Added runtime
  evidence comment10090. That comment mistakenly carried forward old "keep In
  Review" wording; immediate correction10091 explicitly records actual Done,
  no assistant transition and GitHub PR still open. Do not erase the correction.
- Fresh full HTML/snapshot read of Confluence425986, no space instructions per
  metadata; prepended restored-availability checkpoint while preserving all
  previous body/IDs/history and current sharing. Readback validation follows.

## Validation results

- External public/200 and two built assets200. API without JWT401. Admin,
  realms/cac, actuator/health, Swagger and v3/api-docs404.
- SSH works. Nginx enabled/active; delivery timer enabled/active. Last oneshot
  Result=success/exit0, inactive/dead normal for a completed oneshot.
- Eight application and four dependency containers healthy after startup.
  Eight image/revision matches and private loopback binding assertions pass;
  seven backend readiness responses200/UP.
- Accepted main/current.json both
  eeaf5c61f0daa2189e4340511e6186bddfe44271; timer normally reports UNCHANGED.
- PR22 OPEN, mergeCommit and mergedAt null, head
  2e7e73f5327fb93a7766b7c31c25345ecf285bd3. Required backend/frontend/platform/
  secret checks pass for push and PR; metadata passes. CodeQL skipped, not passed.
- Jira115 currently Done without an assistant transition. Source acceptance
  still pending owner review/merge; no status-based GitHub merge inferred.
- No new build/deploy/restart triggered to produce these results.
- Confluence425986 version5 saved and full readback verifies restored checkpoint,
  unmerged PR warning and preserved earlier timeout/history. Public link DISABLED.
  Local whitespace check passed; both new audit journals remain local/uncommitted
  without changing the already green source PR head.

## Changes, cost and recovery

Only this new local Markdown journal and scoped Jira/Confluence availability
updates. Existing untracked journal preserved. No source/code/workflow change,
Git commit/push/merge/branch synchronization, NSG/role/firewall/key change, VM
shutdown/start/restart or data deletion by assistant. No new Azure paid resource;
running VM consumes its existing compute/storage/network charges. Existing
budget alerts are not a cap. No rollback for read-only probes; wiki/comment
history records updates, no removal of earlier evidence.

## Next steps

Owner reviews/merges PR22 when ready. Then verify that new main's CI succeeds,
normal VM timer builds/scans/deploys that exact SHA and public preview remains
healthy; resynchronize developer branches normally after accepted main changes.
Keep HTTP preview non-sensitive; HTTPS/OIDC, Terraform113, budget118, SSH119,
independent recovery and full features/observability remain separate open work.
