# LabSphere progress report — 15 October 2026

Later policy clarification, same day: the owner explicitly removed mandatory
peer approval. Only Lahsen accepts/merges any PR, including his own, after CI;
PR-only main updates and owner-only merge authority remain. Peer-review references
in the original snapshot below are historical. See the current branch-access
policy and owner-only-acceptance journal for the updated configuration.

Audience: project owner and engineering team. Period: work recorded so far through
15 October 2026, Africa/Casablanca. This is a delivery report, not a claim that
LabSphere is production-ready. The status-report skill guided evidence-based
separation of Done, review, pending acceptance and proposed work.

## Executive summary

The development infrastructure and application foundation exist. The Azure VM
has previously verified persistent storage, a private dependency stack, Blob
managed-identity connectivity and local PostgreSQL backup/restore tooling.
The repository contains a French frontend shell, seven Spring Boot applications,
shared security and working CI/security checks. These are foundations, not a
complete business application or a production deployment.

The latest checked foundation commit before this report, `0f1b42a`, passed all
four required CI jobs on both push and PR events. PR2 remains open for independent
review. No merge to main, application image release or production deployment has
been performed. S0 is still open.

Cloud/operator outcomes below are based on the dated execution journals and
user reports, not a fresh Azure/SSH audit during this reporting task. Jira and
GitHub permissions were freshly read during this task.

## 1. Requirements and architectural documentation

Reviewed the requirements and architecture material during earlier project work
and prepared eight strategy documents under `docs/strategy`:

1. Pages, user journeys, domain boundaries and microservice responsibilities.
2. Container images, runtime hardening, Compose and lifecycle strategy.
3. Kubernetes adoption, manifests/operations and readiness gates.
4. GitHub Actions, branching, reviews, security and delivery strategy.
5. Frontend visual direction, colors, typography and accessibility.
6. Backend architecture, service boundaries and integration conventions.
7. Cloud-provider comparison and cost/trial considerations.
8. Supporting tools, logging, monitoring and observability.

These are design/proposal documents, not evidence that every proposed component
is installed. ADR-002 records the user-approved Azure/Blob decision, superseding
historical OCI/MinIO options. ADR-003 records the approved Boot4/Java21 baseline.
Kubernetes, ELK and production promotion remain future implementation work.

## 2. Azure and operator foundation

| Area | Work recorded | Important boundary |
|---|---|---|
| VM | User provisioned vm-labsphere-dev-01, rg-labsphere-dev, East US zone1, D4as_v4, Ubuntu24.04 x64; SSH access verified | Not assistant-provisioned or Terraform-managed; NSG/resource properties not all independently inventoried |
| Storage/runtime | 128GiB persistent disk mounted at /srv/labsphere; Docker/containerd persistent paths and reboot checks passed; Compose5.6.0 observed | Temporary /mnt disk is not durable application storage |
| Dependencies | PostgreSQL16, RabbitMQ4, Redis8 and Keycloak26 deployed from pinned images; all healthy at recorded validation | Private development stack, not production HA; Keycloak start-dev remains development-only |
| Networking | PostgreSQL/Redis have no published host ports; Keycloak/RabbitMQ admin endpoints loopback-only, reached via SSH tunnels | No public application ingress, TLS or production gateway claimed |
| Database separation | Six service schemas/owners, separate Keycloak DB, SCRAM and negative cross-schema/access tests | Business tables, Flyway migrations and complete use-case authorization still pending |
| Administrator | Permanent Keycloak admin, OTP credential presence and absence of temporary bootstrap verified; actual OTP login user-reported | Does not prove SPA-to-API login and token propagation |
| Blob | stlabspheredev01/documents: VM identity read/write, hash, version retrieval and anonymous denial tested | VM-host probe, not document-service adapter or container identity-isolation acceptance |
| Blob cleanup | Synthetic current blob deleted; one tiny historical test version retained and recorded | Seven-day soft delete does not automatically expire that retained version |
| Backups | Root-only local PostgreSQL dumps, checksums, retention guard, daily timer; two isolated restore drills passed | Still on the same VM/disk; off-VM recovery, secret escrow, failure notifications and PITR remain incomplete |
| Budget | User approved USD50/month with reported-spend alerts at USD25/40/50; runbook written | No authenticated creation/readback or email delivery verification recorded; do not call this active |

The portal's historical VM quote was USD0.192/hour compute-only: USD140.16 for
730 hours, or USD46.08 for 240 hours. This is not a fresh price quotation or actual
bill. Disks, public IP, Blob, transactions, retained versions, traffic and taxes
are separate. Credits are not perpetual free hosting; the USD50 target is tight
even at eight allocated VM hours/day. Budget alerts do not cap spending.

Primary evidence: journals for Azure VM creation, persistent storage/Docker,
post-reboot dependencies, Keycloak handover/OTP, Blob identity verification and
PostgreSQL backups. No Azure resources were changed by this reporting task.

## 3. Backend foundation

- Spring Boot4.1.1, Java21, checksum-pinned Maven3.9.16 wrapper.
- Seven executable applications: api-gateway, equipment, maintenance,
  calibration, stock, document and notification; platform-security is a library.
- Shared JWT issuer/signature/time/audience checks, five-role mapping,
  stateless deny-by-default filtering and hidden health details.
- Public health/liveness/readiness probes; structured ECS JSON logs.
- Fifteen Java tests across nine suites passed, including authorization-negative
  checks and all application health tests. CI also tests the runtime scan guard.
- Checkstyle, Spotless, SpotBugs, Enforcer and JaCoCo gates pass. Security-library
  line coverage observed 38/42, approximately90.48%.
- Security remediation upgraded compatible Tomcat/Jackson patch lines to
  11.0.27/3.1.7 without bypassing High/Critical vulnerability failures.

Not implemented: domain CRUD/use cases, repositories/adapters, business DB
migrations, events/outbox, full gateway routing/CORS, Azure document adapter,
end-to-end Keycloak token flow or production deployment. Mock JWT tests do not
replace testing real token issuance/JWKS/audience/policies.

The80% backend coverage gate currently covers non-bootstrap code per module;
it is not the differential new-code coverage gate described in SCRUM-71's original
acceptance. That distinction remains open, not silently redefined.

## 4. Frontend foundation

React19/Vite8/TypeScript development shell, French-first module navigation and
an explicit API/OIDC-not-connected state. Visual foundations use IBM Plex Sans,
teal action color, restrained laboratory-register layout, visible focus and a
responsive navigation layout. No fake laboratory data or invented KPI success.

Typecheck, ESLint, formatting, two component tests, production build and npm
audit passed. Current small App coverage is not whole-product test coverage.
Business screens/forms, authentication, real API wiring and end-to-end tests
remain to be built. Local visual inspection is not an Azure deployment.

## 5. Containers, CI and security

Prepared digest-pinned, non-root backend/frontend Dockerfile sources. Their
existence does not prove application images were built, scanned, signed or run;
local image-build acceptance remains unverified because the local Linux daemon
was unavailable. The previously deployed dependency images are a separate fact.

GitHub Actions currently validates personal-branch changes before main:

| Required check | Actual gates |
|---|---|
| Backend quality | Maven build/tests, formatting, static analysis, coverage, Maven vulnerability scan, packaged-JAR scan and seven-app scan-coverage guard |
| Frontend quality | Locked install, types, lint, formatting, tests/coverage, build and npm audit |
| Platform safety | Python/backup safety tests, shell syntax and Compose validation without startup |
| Secret scan | Checksum-verified Gitleaks, history and checkout scanning with redacted output |

Actions are SHA-pinned; reports have limited retention. Both POM and actual
runtime-archive scans passed with no High/Critical findings at the recorded runs.
That is not an OS/container scan or comprehensive security certification.
CodeQL remains conditional/skipped, not passed. Dependabot configuration exists;
after explicit approval, verified app29110 may manage only dependabot/** branches.
Its active rule excludes main/human branches/tags and does not prove a scheduled
dependency update has executed. No production credentials, deployment runner,
image signing/provenance, registry publication or staging/prod promotion claimed.

Verified pre-report runs on `0f1b42a`:

- [Push CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38758253228).
- [PR CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/38758264066).
- [PR2](https://github.com/LahsenAitOiahmane/LabSphere/pull/2), awaiting review.

Later commits containing this report need their own check results; the linked
runs must not be represented as validating an unpublished future commit.

## 6. Jira reconciliation and current S0

Corrected the S0/S1 naming and membership after explicit user approval, retaining
assignees/dates and without closing a sprint. S0 is active sprint16; S1 future15.
Historical date overlaps were not replanned. Manual Jira updates are not proof
that Jira-GitHub automation works. The live project prefix is SCRUM, not the old
CAC examples in some documents/issues.

The current S0 inventory is ten issues: four Done operator tasks, four In Review
foundation stories and two To Do items. These counts are not a whole-product
completion percentage. Security SCRUM-73 is tracked separately and remains
In Progress; it was not silently moved from S1.

| Issue | Status | Remaining acceptance / evidence |
|---|---|---|
| [SCRUM-67](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-67) | In Review | Repo/review conventions and branch rules implemented; independent review remains |
| [SCRUM-68](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-68) | To Do | Real Jira-GitHub integration and PR-triggered automation |
| [SCRUM-69](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-69) | In Review | VM dependencies verified; fresh-laptop portability/review pending; MinIO title is historical |
| [SCRUM-70](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-70) | In Review | Boot4/Java21 source and CI verified; independent review/deployment acceptance pending |
| [SCRUM-71](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-71) | In Review | CI passing; original differential-coverage acceptance distinction still open |
| [SCRUM-109](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-109) | Done | Manual VM/persistent disk validation, not Terraform |
| [SCRUM-110](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-110) | Done | VM managed-identity Blob smoke test, not business adapter |
| [SCRUM-111](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-111) | Done | Permanent Keycloak administration/OTP and temporary-account removal |
| [SCRUM-112](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-112) | Done | Local PostgreSQL backups and isolated restore, not off-site DR |
| [SCRUM-113](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-113) | To Do | Newly approved Azure Terraform adoption scope with no destructive replacement |
| [SCRUM-73](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-73), outside S0 | In Progress | Security pipeline acceptance, including CodeQL entitlement/execution |

SCRUM-72 could not be retrieved by key or prior ID; the user confirmed its absence.
After presenting scope and obtaining approval, created SCRUM-113 under SCRUM-58
in S0. It is a new audit trail, not restored historical data; disappearance cause
unknown. No Terraform operation was run and nothing was falsely marked Done.

## 7. Branch ownership requested and applied in this task

Active server-side rulesets enforce the verified GitHub identities below. All
collaborators retain repository read access; Git branches are not read-isolation
boundaries. Only the owner keeps repository administration.

| GitHub account | Human write permission |
|---|---|
| Sultan-zd | Normal pushes to sultan only |
| MAITO465 | Normal pushes to mohamed only |
| 4n4s2l2rn | Normal pushes to anas only |
| LahsenAitOiahmane | All branches; sole main merger; repository administration |

Other human branch names and release tags are owner-only. Teammates cannot
force-push or delete branches. Existing main protection still requires reviewed
PRs, one independent approval, four strict checks, conversation resolution and
linear history, with no force pushes/deletion and admin enforcement. Owner-only
merge authority does not disable those checks or make author self-approval valid.
Teammates may review PRs, but cannot merge them into main.

The branch-policy document and JSON exports describe the exact active settings.
Effective-rule and actor readback verified the mapping; no teammate's credentials
were used, no impersonation performed and no intentionally forbidden write sent.
An actual signed-in teammate rejection test remains a useful final operational
check, not something to claim as already executed.

## 8. Next implementation order and open risks

1. Obtain independent review of PR2; only Lahsen performs the protected squash
   merge once acceptance/checks permit it. No auto-merge was enabled.
2. Finish S0 gaps: Jira-GitHub automation, local portability, coverage acceptance,
   deployment acceptance, CodeQL/security acceptance and Azure IaC adoption.
3. Complete off-VM backups, recovery secrets, budget verification and failure
   alerting before relying on this host for irreplaceable business data.
4. Implement real Keycloak SPA login, gateway routing and one equipment/Flyway/API
   vertical slice with integration, authorization-negative and browser tests.
5. Build/scan/sign/publish application images, deploy staging from main, verify
   smoke/E2E and rollback, then add approved production promotion.
6. Expand domain slices and measured observability; adopt Kubernetes/ELK only
   through their readiness/capacity/cost gates, not by claiming plans are deployed.

Confluence publication was requested. Space listing and content search both
returned404 with "Site temporarily unavailable"; no page was created. The local
report remains available for publication once access/destination is resolved.
No Confluence space, paid plan or external infrastructure was created to work
around that access failure.
