# README onboarding, branch synchronization and runtime inventory

Date:2026-10-17, Africa/Casablanca. Work in progress.

## Request and scope

Recheck/synchronize developer branches without losing work; report service,
container and pipeline counts/names; confirm isolated laptop development and the
owner-reviewed main-to-Azure flow; reorganize README with every maintained folder,
frontend/backend/microservice/database guides and documentation/agent reading map.

## Actual inspection

- `Get-Content AGENTS.md`, `git status --short`: existing prior journal modification
  and untracked post-PR23 verification journal preserved, not discarded.
- `git fetch origin`, `git rev-list --left-right --count`, `git diff --quiet` and
  `git rev-parse`: accepted main7232386c701b43a7f0e1eae76543411d0ab22806 unchanged.
  All4 personal remote trees already match main exactly. Sultan/Mohamed same SHA;
  Anas f4f3415 and Lahsen1b4adf3 have extra preserving history, no source difference.
  No reset/force-push or redundant mutation performed just to change commit IDs.
- Read README, reactor/modules, frontend package/config, three Actions workflows,
  local/VM Compose, PostgreSQL initialization, actual directory/file inventory,
  ADRs, local/delivery guides and relevant strategy documents. Current code/runtime
  takes precedence over dated proposals (OCI/MinIO/Boot3/production promotion).
- Strict known-host SSH read-only `docker ps`:12 healthy long-lived containers,
  eight apps/seven backend executables, four dependencies. Host nginx and delivery/
  health/renewal timers active; current release7232386. No VM changes made.
- Internal-knowledge skill used to reconcile docs. Rovo's requested limit5 was
  rejected (minimum10); retried10 successfully, found team readiness report.
  Some connected search sources unavailable; no claim of exhaustive external search.

## Findings / planned documentation corrections

Six business services plus API gateway=seven executable backend services;
platform-security is a library, not an eighth backend service.12 running containers
=seven backend +one frontend +PostgreSQL/RabbitMQ/Redis/Keycloak. Host edge nginx,
managed Azure Blob and short-lived build/scanner containers are counted separately.
Three committed Actions workflows: CI, PR metadata, optional disabled CodeQL.
Four required CI jobs are NOT four workflows. Separate VM main-delivery pipeline
is systemd, not a fourth GitHub Actions workflow or a generic Actions runner.
PostgreSQL:one instance, cac database/six owner schemas, separate Keycloak database.
Adapters/migrations/business routes/OIDC remain feature work, not finished domains.

## Changes / validation

Rewrote root README with contents, unambiguous6domain/7backend/8Maven/12container/
3workflow+1VM pipeline counts, every maintained folder, private/generated exclusions,
database roles/schemas versus unimplemented adapters, local Windows/Linux commands,
frontend/backend feature guides, PR review/delivery, all-MD agent reading order and
remaining operations. Existing language/requirements documents retained unchanged.
Internal-knowledge reconciliation makes accepted ADR/source override stale plans,
without claiming proposed tools/features installed. Updated the strategy index's
supersession banner and build-config's stale App-only coverage statement. Added
prior final health verification and this task to the Jira journal evidence index;
handoff checklist now has a clear final-PR23 checkpoint before historical pending
gates. Preserved prior local journal edits and include them in the reviewed docs.

Actual commands: `py -3 infra/local/dev.py config` passed LOCAL_CONFIG_VALID. This
helper initializes/preserves private local credentials without printing them;
no VM credentials are read. `doctor` exited1: local Docker engine off; Python3.13.5,
globalJava25.0.1/Node22.18.0 detected. README recommends Java21/Node24 matching CI,
not the incidental host versions. No Docker daemon started/settings changed, no
containers or fresh laptop app startup claimed. Prior Linux CI/Windows dependency
startup evidence remains historical, not this command's result.

`frontend/node_modules/.bin/prettier --write` formatted only README/build-config/
strategy index; no dependency install or source formatting change. The read-only
`.tools/verify-readme-onboarding.py` checks relative links/anchors, reactor modules,
actual ports, workflow/job definitions, Compose dependency names and frontend
commands/coverage inventory. Initial check falsely expected unpadded table rows
after Prettier; corrected validator to accept Markdown column whitespace, not
documentation content. Further check results and PR state appended below.

Jira102 already covers README/docs, so reused it instead of creating a duplicate;
comment10099 records scope, counts and local runtime limitation. It stays In
Progress because final OpenAPI/user documentation is not completed by onboarding.
No app runtime, dependency, CI policy or branch-protection modifications.

### Completed local documentation checks

- Read-only README validator passed56 relative paths and26 heading targets;
  asserted actual8 Maven modules/7 executables/6 domains, service ports/schema
  identities,4 Compose dependencies,3 workflow filenames/4 CI job names and
  current frontend commands/coverage inventory. No network or secret reads.
- Prettier check passed for root/build-config/strategy READMEs; `git diff --check`
  clean. Changes are Markdown only; no Java/TypeScript/SQL/Docker/workflow changes.
- `py -3 -B -m unittest discover -s infra/local -p 'test_*.py'`:23 run,4 skipped,
  no failures (19 actually executed). These are safeguards, not a running engine
  or new full-stack startup proof. Linux CI will provide the current commit's
  runtime/build gates; do not pretend local Docker was started.
- Corrected prose spacing and re-ran formatter/validator; maintained file links
  continue to resolve. Do not count the prior whitespace-only validator failure
  as a source defect or lower an acceptance check.

### Submission boundary

Personal branches already equal current accepted main. New README and journal
changes stay on the owner's review branch until acceptance; never spread an
unaccepted README to teammate branches or push directly to main. Source PR and
CI follow. No promise all production, final OpenAPI or business work is finished.

## Cost / rollback / next steps

### PR submission checkpoint

Committed Markdown only as426b43b74e86e37b79b4651e10d49ae26e2e0d3c; owner-authorized
non-force push to lahsen, no main push. Created/attached PR24 (SCRUM-102), read-only
validation after commit still passes. Initial push CI39055921499 and PR
CI39055925605; frontend/secrets passed at first check, remaining jobs pending.
No success inferred for unfinished runs. README open-in-Codex request was queued,
not a claim the user already saw that panel.

Automatic Jira PR-created rule moved102InReview; full criteria still include final
OpenAPI/C4/user docs. After reading its description/transitions, restored102 to
InProgress and explained the narrower README review in comments10099/follow-up.
No false Done or duplicate story. Safe branch comparison is a no-op here because
all4 personal remote trees already equal7232386; source README review lives on
owner lahsen, while three friends' branches stay exactly accepted main.

### Exact-source final CI

Push39055921499 and PR39055925605 both completed success on426b43b, all4 required
jobs. Jira linkage39055925586 passes; CodeQL39055925582 skipped, not passed.
`gh pr checks24` read back all exact-head results. PR changes are8Markdown files
only. Owner asked to review/merge; no agent approval, bypass merge or main push.
Jira102 final source evidence comment added and story stays InProgress because
the final OpenAPI/C4/user manuals remain outside this README delivery.

Latest verification additions to this journal are local until the next reviewed
documentation change. No unaccepted verification edit is silently pushed to main
or copied to developer branches. Functional/docs source delivery is in PR24;
branch propagation of the new README awaits owner merge.

No new cloud resources/licences planned. Existing VM/storage/IP charges continue;
source CI consumes existing GitHub allowance. Documentation rollback is a reviewed
revert; branch sync must preserve newer work, never reset/force to align SHAs.
Record exact local checks and PR state before completion. README changes need
owner merge to reach main/teammates; don't distribute unaccepted source as main.
