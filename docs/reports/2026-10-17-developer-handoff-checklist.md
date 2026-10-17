# Developer environment handoff — 2026-10-17

Audience: Lahsen and developers. Africa/Casablanca. Development-ready is not
production-ready. Evidence: SCRUM-120 and same-date HTTPS/health journal.

## Superseding final checkpoint

Owner merged PR23; main7232386 passed all4 required jobs in CI39054095686 and the
normal VM timer automatically deployed it at17:37:09UTC. Actual HTTPS `/health`
renders12/12Actif and refresh works;8 image IDs/revisions/scans match recorded main,
4 dependencies remain healthy,13 raw ports still private. All4 personal remote
branch trees match main with histories retained. SCRUM-120Done; Windows native
Vitest startup limitation remains121ToDo. The pending source/rollout gates below
are historical checkpoints, now satisfied on Azure, not remaining merge requests.
See [final proof](../journal/2026-10-17-post-pr23-health-handoff-verification.md)
and [current README onboarding](../../README.md). Each developer must still fetch/
merge and verify their own PC; production/S0/operations scope is not all Done.

## Verified checkpoint

- Accepted main96f74ce (owner-merged PR22) deployed; all8 apps/4 dependencies healthy.
  Four required CI jobs, admin enforcement, no force-push and no peer approval
  dependency retained. Owner-only server controls unchanged.
- Sultan/Mohamed fast-forward to main; Anas history preserved by5378590 with exact
  main tree. Lahsen includes main plus review work. Not proof laptops pulled yet.
- Trusted IP HTTPS, HTTP308,13 raw ports inaccessible, admin/Actuator404. Certificate
  issuance/renewal deploy-hook dry runs passed; daytime/boot renewal enabled.
- Host collector reports12 sanitized states. Frontend `/health` needs its source
  PR accepted and main deployed before the new page is live.

## Final handoff gate for THIS change

1. New PR must pass required CI; Lahsen alone reviews/merges it.
2. Let normal main delivery build/test/scan/deploy; verify release SHA/images and
   actual rendered `/health` rows over trusted HTTPS, not just SPA200.
3. Synchronize personal branches to newly accepted main, preserving any newer work.
4. Each developer pulls and runs local startup/tests; never share root VM keys.

No additional platform feature is needed just to begin coding locally. These are
the remaining acceptance steps for this change, not a claim future work vanished.

## Daily developer workflow (proposed laptop commands)

Sultan-zd=`sultan`; MAITO465=`mohamed`;4n4s2l2rn=`anas`. Preserve uncommitted work
with a commit/stash before merging; never reset/force to get a matching branch.

```bash
git status
git fetch origin
git switch sultan  # substitute only YOUR assigned branch
git merge origin/main
python infra/local/dev.py up
```

Follow infra/local/README.md. Requirements: Java21, repository Maven wrapper,
Node24, Docker Linux engine. Run `./mvnw clean verify` (Windows `mvnw.cmd`) and
frontend `npm ci --ignore-scripts`, typecheck/lint/format:check/test/build. Push
only your branch, PR to main with real SCRUM key, wait for Lahsen; owner PRs do
not need another member's approval. Never commit local secrets or data.

Frontend uses relative `/api/`, not hardcoded host ports. Gateway/business APIs
are developer work, not supplied by the health page. New microservices require
reviewed Compose/delivery/health allowlist updates and tests to join deployment.
Branches naturally diverge during features; don't automatically overwrite them
with main. Merge latest main regularly without destroying developer work.

## Developer work, not environment blockers

SCRUM-75 navigation/layout,76 real gateway routing,80 SPA OIDC, domain CRUD/events,
Blob adapter92, contracts and tests remain. HTTPS does not complete login: public
issuer/client, redirects/origins, secure cookies and real end-to-end auth tests
are required before exposing sign-in or using real sensitive information.

## Owner operations still required over time

| Item | Boundary / next action |
| --- | --- |
| SSH119 | Screenshot still sourceAny22. Choose trusted IPs, verify second session, narrow without lockout. |
| Budget118 |50USD/25-40-50 alerts approved; creation/delivery unverified, needs Azure management login. |
| Terraform113 | Existing-resource adoption To Do; S0 not fully closed. No apply/import claimed. |
| Recovery103 | Off-VM full restore demonstration In Progress; local backup is not full DR. |
| TLS99 | TLS portion live; OIDC/DAST/hardening In Progress, no attack scan/production approval. |
| Availability |23:00 Morocco shutdown retained; start for shared testing. Continuous uptime changes cost. |
| Maintenance | Certificate renewal, patches, disk, backups and private read-only GitHub credential expiry. |

Friends can begin feature development from the accepted foundation. No honest
handoff promises the owner never reviews PRs or maintains cloud operations again.
