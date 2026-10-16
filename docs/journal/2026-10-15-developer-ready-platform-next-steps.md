# Developer-ready platform: next steps and planning journal

Date: 2026-10-15, Africa/Casablanca. Scope: finish the shared engineering/platform
foundation so the other developers can focus on assigned application features.
Planning and read-only inspection only; PR2 must remain unmerged at the user's
explicit request. This document does not authorize any deployment or access grant.

## Evidence gathered and why

- Read AGENTS.md, generate-status-report skill and full report templates. Used the
  skill to separate actual Jira states, acceptance evidence and future proposals.
  Audience/scope: the owner and team, current S0/platform handoff. Earlier requested
  Confluence publication remains pending usable access and a space destination;
  no new page write attempted in this planning task.
- git status --short: preserved the modified owner-acceptance journal and the two
  untracked prior journals. Do not sweep unrelated work into a commit.
- Read current CI workflow, operator Compose README, backup/budget runbooks,
  progress-report next steps and CodeQL configuration to identify actual gaps.
  Old report peer-approval language is historical: current policy is owner-only
  acceptance with zero mandatory peer approvals, not another review dependency.
- Jira JQL project=SCRUM and sprint in16/15, max100, isLast=true: existing S0/S1
  items/statuses/assignees. No new tickets, reassignment or transitions performed.
- gh pr view2: OPEN, headb4a94ac815e126ce6c2063b4137ec50d3172ef34. Read branches:
  main5e459f2; lahsenb4a94ac; anas/mohamed/sultan03c3fa7. Current foundation is not
  integrated into main or those personal branches. No branch was synchronized.
- rg --files: only CI and conditional CodeQL workflow sources currently present;
  no claim of functioning image-publication/staging/production pipelines.

## Current baseline

S0 has ten issues: four Done operator tasks109-112; four In Review67/69/70/71;
two To Do68/113. Related security73 remains In Progress in S1. S1 also contains
Keycloak74 In Review, React/layout75 and gateway76 In Progress, equipment77 and
search78 To Do. Existing owners are unchanged:75/78 Sultan,76/77 Anas,70 Mohamed,
platform/identity issues predominantly Lahsen. This is not a reallocation plan.

VM, persistent disk, private dependencies, VM-to-Blob smoke test, permanent admin
and local backup/restore have recorded validation. CI on the latest foundation
commit has passed, but the frontend/backend are still shells/skeletons. A passing
build does not implement business logic, real login, image deployment or recovery.

## Target: what developers should receive

A documented baseline they can clone from accepted main; start safe local
dependencies without root-only VM secrets; run frontend and service skeletons;
run tests/builds; open a PR; see reliable CI feedback; obtain owner acceptance;
and later observe their accepted change deployed to a controlled development
environment. They should not need to redesign access, pipelines or shared
infrastructure for every feature. Ongoing operations do not disappear after handoff.

## Work sequence and testable exit criteria

### 1. Portable local development — start here (SCRUM-69/70)

Separate the laptop workflow from the privileged VM operator stack. Add safe
development configuration, non-secret environment examples, local disposable
credentials/identity fixtures and reset instructions restricted to disposable
local state. Do not copy live VM/Keycloak secrets or use real laboratory data.
Retain the approved Azure Blob choice; align obsolete MinIO acceptance wording
explicitly rather than silently introducing another production storage service.

Provide a short bootstrap/check command, required tool versions and conflict/port
troubleshooting. Validate a clean checkout on a laptop/clean runner, then have a
teammate independently reproduce it when the baseline is accepted. Demonstrate
dependency health, service health/structured logs and frontend startup. Keep real
SPA authentication/gateway routing separate from a bootstrap-success claim.

### 2. Finish trustworthy quality/security gates (SCRUM-71 and related73)

Implement and test the original80% new/changed-code coverage criterion; preserve
the existing module gate, with explicit handling of added/deleted/renamed files
and source-only changes. Prove the differential check fails with inadequate tests.
Keep current formatting, static analysis, secret, dependency and runtime-JAR scans.

Verify CodeQL entitlement/availability rather than merely switching on a guarded
workflow. If unavailable, obtain a policy decision on an alternative SAST gate;
do not purchase a plan or present a skipped workflow as successful. Validate the
approved security gates actually block a controlled synthetic failing case without
committing real secrets or shipping intentionally vulnerable dependencies.

### 3. Jira-GitHub integration (SCRUM-68)

Use SCRUM keys and the real branch/main policy. Validate links and PR-open/review
events against a controlled test issue or agreed existing issue. Owner acceptance
is authoritative; another member's approval cannot merge main. A merge event must
not mark an issue Done when its remaining acceptance/deployment checks are unmet.
Automation needs real connection/events and tested permission boundaries, not
manual connector comments. Any installation/account permission needed is a
specific operator authorization step, not assumed from writing workflow source.

### 4. Container and delivery automation (cross-cutting platform work)

Before publishing: build actual app images, run container health smoke tests,
scan OS/runtime content, generate SBOM/provenance/signing configuration and retain
safe evidence. Dockerfile existence and packaged-JAR scans do not satisfy this.
PR checks must not receive production/cloud write credentials.

Prepare main-only immutable image publication, least-privilege registry access,
approved dev/staging deployment, readiness/smoke checks and rollback to a known
digest. Use the accepted Compose-first VM baseline for the immediate shared dev
environment; do not silently provision AKS or replace the hosting decision.
Public exposure, DNS/TLS, service credentials, environment approvals and deployment
identity need review before execution. Do not put a privileged general PR runner
on the shared VM or expose all backend/database/admin ports.

Publishing/deploying from main cannot be accepted end-to-end while the user
deliberately leaves the foundation PR unmerged. Prepare/test safely on lahsen,
then verify the protected main path only after explicit owner acceptance. Domain
E2E acceptance follows the relevant application feature, not empty skeletons.

### 5. Azure reproducibility (SCRUM-113)

Inventory existing resource IDs/configuration, prepare pinned Terraform and secure
state/authentication, imports, validation/security CI and recovery instructions.
Review a plan with no accidental deletion/replacement; do not recreate existing
manual resources. A task/plan is not permission to apply, create state storage,
grant Azure roles or incur new cost. Keep this real S0 requirement open until its
accepted scope is fulfilled; local onboarding need not wait for every IaC step.

### 6. Operational safety and minimum observability

Verify whether the approved budget/alerts were actually created; no authenticated
creation/readback is currently recorded. Complete off-VM encrypted recovery copies,
restore from the downloaded copy, separate recovery secrets and backup failure/
staleness notifications. Do not call same-disk backups disaster recovery.

Add bounded log retention, health/failure alerts and a small operator dashboard/
runbook appropriate to the existing dev host. Full Kubernetes/ELK adoption remains
a separately tracked strategy, capacity/cost decision and implementation phase;
neither is a prerequisite for a developer to start feature code. If they are
mandatory project deliverables, keep them in the backlog rather than call them
implemented or remove them from scope.

## Handoff boundary and owner decisions

When ready, only the user accepts/merges the reviewed foundation to main. Then
each developer fetches/merges accepted main into their own branch without reset
or force-push. Prove clone/start/test/PR/owner-acceptance and dev-deployment path
from that real baseline. Until that point, do not claim the current main is the
foundation used by teammates. Never merge PR2 just to simplify this plan.

Preserve current assignments. Feature work includes frontend pages/forms/search,
real SPA OIDC wiring, gateway routing/CORS, equipment CRUD/codification and domain
database migrations/events/authorization/tests. Shared identity configuration,
contracts and test scaffolding must be coordinated with those feature owners;
do not pre-empt their implementation or overwrite unpushed work. Mohamed's next
feature allocation should follow the board/team decision, not an invented role.

The distinction is developer-ready versus production-ready. The first target
does not require every later business module; full production readiness cannot
be verified before application behavior and end-to-end tests exist. Platform
reliability, patching, backup drills and cost/security monitoring remain ongoing.

## Validation, changes, cost and recovery

This task created only this local planning journal. No runtime/source pipeline
implemented, no merge/branch sync, no Jira mutation, no paid plan/resource/app
installation, no credential access or Azure command. No new CI run initiated.
Current findings come from read-only repository/Jira inspection and historical
operator evidence, not a fresh cloud audit. No rollback is needed.

Planned registry/artifact/CI/storage/monitoring activity may consume allowances or
credits. Quantify costs and request necessary access/provisioning authorization
before changes; the existing approved USD50 notification budget is not a spending
cap. No estimate, purchase or deployment is approved by this planning document.

Immediate next implementation recommendation: SCRUM-69 portable local bootstrap,
with its health checks and onboarding runbook, followed by the missing quality/
security gates and Jira automation. Do not start another cloud resource just to
claim progress. Publish to Confluence only after usable access/destination is
provided; retain this Markdown copy meanwhile.
