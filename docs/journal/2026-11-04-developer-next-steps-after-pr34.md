# Developer handoff after the verified PR34 rollout

Date: 2026-11-04, Africa/Casablanca.

## Request and actual checks

User requested next steps and a message to send their friend. Executed
`gh pr view 31 --json state,title,url,headRefOid,baseRefName,mergeable,mergeStateStatus`
to verify the feature PR is still open, title Sultan, unchanged reviewed head
`bb5e2065e63c2c3509eee74d7102b3beb0573b82`, targeting main. GitHub currently
returns UNKNOWN for mergeability; do not represent that as a freshly confirmed
conflict result. Read docs/reviews/2026-11-04-pr31-equipment-review.md to retain
the exact-source findings and `git status --short` to preserve existing journals.

## Advice / proposed work, not execution

1. Keep PR31 open pending corrections; PR34 has separately shipped successfully.
2. Friend merges current origin/main into their own sultan branch normally,
   resolves any conflicts while retaining the security/CI changes, and pushes
   to sultan. Do not reset their branch to main or discard developing features.
3. Fix compiled localhost identity configuration for public HTTPS, coordinate
   narrow Keycloak redirect/issuer/CSP/public login configuration, and test actual
   login/refresh/logout. Never expose the raw Keycloak management/admin ports.
4. Restore URL-backed live register filters/pagination/history and regression
   tests. Update the PR title/body with real Jira keys, scope and evidence.
5. Friend documents DB/Flyway/secret/gateway requirements. Platform operator
   reviews and prepares the separate installed-controller/environment adoption
   and recovery procedure. Merging source does not update the root-installed
   controller automatically; never run arbitrary PR code as root.
6. Re-review the updated feature diff and fresh exact-source CI; validate local
   migrations, permissions and connected user flows. Owner alone accepts main.
7. After approved prerequisites and owner merge, verify exact-main CI, automatic
   Azure rollout, public identity/equipment workflows, health and recovery.

Suggested normal Git commands for the friend (NOT run in this task):

```bash
git switch sultan
git fetch origin
git merge origin/main
# Resolve any conflicts deliberately; run the documented local checks.
git push origin sultan
```

Preserve/commit their own uncommitted work before integrating. No force push,
branch reset or direct main push is proposed. Local development and feature
testing remain the developer's job; shared privileged deployment prerequisites
remain coordinated platform work. Do not merge PR31 just because its old checks
are green. Current report covers one business service (equipment), gateway and
connected frontend, not two independently implemented business services.

## Changes, cost, validation and recovery

Only this journal and user-facing advice were created. No Jira/PR comments,
messages to teammates, status transitions, Git branch mutations, VM changes or
new services. Existing dirty journals preserved; no extra cloud cost. Previous
rollout evidence remains in 2026-11-04-verify-pr34-azure-rollout.md. Prior reviewed
findings still apply to PR31's unchanged head; its next revision needs re-review.
Nothing live to roll back; this journal may be corrected by a normal docs edit.
