# LabSphere

French-first CAC-UCA laboratory equipment, maintenance, calibration, stock and
evidence platform. This repository is at the **foundation stage**, not a finished
application. Hosting is Azure; OCI/MinIO proposals in older documents are
superseded by [ADR-002](docs/adr/0002-azure-and-blob-storage.md).
The backend now targets Spring Boot 4.1.1 / Java 21 under
[ADR-003](docs/adr/0003-spring-boot-4-java-21.md); older Boot 3.5 proposals are historical.
Compatible security patch overrides currently align Tomcat at 11.0.27 and Jackson
3 at 3.1.7; see the [remediation journal](docs/journal/2026-10-15-boot4-dependency-security-remediation.md).

## Project structure

```text
backend/
  platform-security/      JWT issuer/expiry/audience and five-role conventions
  api-gateway/            Secured bootstrap; routing implementation pending
  equipment-service/      Equipment and life-record boundary
  maintenance-service/    Plans and interventions boundary
  calibration-service/    Calibration and quality boundary
  stock-service/          Inventory boundary
  document-service/       Document metadata and Azure Blob adapter boundary
  notification-service/  Alerts and delivery boundary
frontend/                 React 19, Vite, TypeScript, French development shell
build-config/             Shared static-analysis configuration
.github/                  CI, dependency updates, review conventions
infra/                    Existing private development dependencies/operator tools
docs/                     Requirements, strategy, ADRs, runbooks and task journals
```

Services currently have secured bootstrap/health tests, not CRUD, persistence,
events or production authorization policies. Do not treat package scaffolding as
an implemented domain. platform-security contains no shared business model.

## Prerequisites and local checks

Start local dependencies with Python3.12+ and a local Linux Docker engine:

```powershell
py -3 infra/local/dev.py up
```

This creates only local development credentials and validates four healthy
dependencies. Linux/macOS use python3. See the [laptop setup guide](infra/local/README.md)
for prerequisites, ports, safe lifecycle and troubleshooting. It does not deploy
or read secrets from the Azure VM. Application start commands follow below.

Java 21 recommended (compile target 21; Boot-compatible JDK 21-25 accepted),
Node >=22.12 (CI uses Node 24 LTS), Git. Maven 3.9.16 is checksum-pinned by its
generated wrapper; no global Maven install needed. Frontend lockfile is committed.
Use npm 11.21.0 if npm 10 hits its optional-peer resolver bug.

PowerShell from the repository root:

```powershell
.\mvnw.cmd -B -ntp verify
Set-Location frontend
npm.cmd ci --ignore-scripts
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run build
npm.cmd audit --audit-level=high
npm.cmd run dev
```

Linux/macOS: bash ./mvnw -B -ntp verify; frontend commands use npm instead of npm.cmd.
Format Java with the wrapper's spotless:apply goal, frontend with npm run format.
The frontend development server binds to 127.0.0.1 only and clearly displays that
API/OIDC integration is pending; it contains no laboratory data or fake KPIs.

## Backend runtime and identity

After verify, run one packaged service with java -jar on its target JAR. Default
ports: gateway 8080; equipment 8082; maintenance 8083; calibration 8084; stock
8085; document 8086; notification 8087. The private development Keycloak uses
localhost:8081 through an SSH tunnel. No application service is deployed by CI.

- OIDC_ISSUER_URI defaults to http://localhost:8081/realms/cac for local development.
- OIDC_AUDIENCE defaults to labsphere-api. Configure a Keycloak audience mapper
  and test the application token flow before claiming login works.
- Services validate JWT signatures, issuer, expiry and audience, then allow only
  the five known realm roles. Every new business use case needs narrower role/pole
  authorization and corresponding negative tests; the shared filter is not enough.
- Public paths are health/liveness/readiness only; health details are hidden.
- There is no permit-all developer profile or checked-in token/password.
- Startup currently resolves issuer metadata/JWK configuration against Keycloak;
  keep the issuer reachable and consistent with the JWT issuer. Unit/context tests
  use a mocked decoder, and do not prove real Keycloak token issuance.
- Database/RabbitMQ/Blob adapters, migrations, routes, RFC 7807 errors, CORS
  allowlist and SPA login are separate implementation steps, not completed here.

The VM operator dependency stack is documented in [infra/compose](infra/compose/README.md).
It expects root-owned VM secret paths; use [infra/local](infra/local/README.md)
for fresh-laptop development, not the VM operator deployment script.
Never rerun the first-use disk bootstrap to start development.

## Branches, reviews and CI

Active GitHub rulesets enforce human branch ownership: Sultan-zd -> sultan,
MAITO465 -> mohamed, 4n4s2l2rn -> anas; LahsenAitOiahmane keeps access to all
branches and is the only account allowed to merge to main. Teammates can still
read the whole repository and review PRs, but cannot write other branches,
force-push/delete branches or create release tags. Other branch names are
owner-only, except that the verified Dependabot app may manage dependabot/**
branches. That bot exception does not include main, tags or human branches.
See the [branch access policy](docs/github/branch-access-policy.md) for actual
ruleset IDs, validation and automation limitations.

Changes reach main only through owner-accepted PRs. Use titles such as feat(equipment): SCRUM-77 add equipment
creation. Jira's actual project key is SCRUM, despite CAC examples in old proposals.
Use squash merges. Only Lahsen accepts/merges, including Lahsen-authored PRs;
no teammate approval is required. GitHub does not permit author self-approval,
so the owner's explicit merge is acceptance. Required checks and the PR-only
main policy remain enforced; nobody pushes directly to main.

The separate `Jira linkage` PR check requires real `SCRUM-n` title syntax without
renaming personal branches. Only verified Dependabot PRs from this repository's
`dependabot/**` branches are exempt. This is metadata validation, not an enabled
Jira integration or an additional required branch-protection context yet. See
[Jira-GitHub setup and acceptance](docs/github/jira-github-automation.md) for the
live connection steps, policy safeguards and remaining event tests.

CI runs for personal-branch/main pushes, PRs to main and merge queues. Four stable
checks: Backend quality, Frontend quality, Platform safety, Secret scan. Tests and
builds on personal branches are validation, not production releases. Backend gates
include Maven tests, formatting, Checkstyle, SpotBugs and 80% line coverage on
non-bootstrap code; frontend gates include typecheck/lint/format/tests/build,
80% coverage on the current App component and npm audit High/Critical failures.
Backend CI also requires >=80% coverage of changed executable Java lines, using
the exact PR head and merge base. Missing reports/source mappings fail closed;
see the [coverage policy and local commands](build-config/README.md). This does
not make the current App-only frontend coverage whole-product coverage.
Trivy checks both Maven dependencies and packaged runtime archives. A coverage
guard requires every executable service JAR to appear with a package inventory;
both JSON scan reports are retained with backend reports. Gitleaks scans history
and checkout.
Dependabot is configured to propose Maven/npm/Action/Docker updates weekly;
its branch-writing permissions must also satisfy the active rulesets.
Actions are SHA-pinned.

The required Secret scan job also runs offline Semgrep CE with15 repository-owned
blocking security rules, real positive/negative engine fixtures and complete-file
scan validation. See the [source-security policy](build-config/security/README.md).
This is the owner's approved private-repo SAST choice, not CodeQL equivalence,
an exhaustive vulnerability audit or a Sonar quality-rating claim.

CodeQL is prepared but disabled unless ENABLE_CODEQL=true and the private repo has
the required entitlement enabled. A skipped scan is NOT a passing security gate.
There are no cloud credentials, PR deployment permissions or VM self-hosted runners.
Hosted-runner minutes/artifact storage can consume the private account's allowance.

Repository settings are not enforced merely by these files. Main protection was
applied and read back on 2026-10-15. The user's later owner-only clarification
supersedes the initial peer-approval setup: PR required, zero required peer
approvals, no mandatory code-owner/last-pusher approval, resolved conversations,
four strict CI checks, linear history, admin enforcement and no force/deletion.
CODEOWNERS now routes review to the owner; server-side rules restrict main merges
to the owner. CODEOWNERS changes take effect after integration into the base branch.
See the [protection journal](docs/journal/2026-10-15-main-branch-protection-enforced.md).
A protected production environment is still future delivery work. No optional
review grants another collaborator permission to merge main.

No commit, push, PR, branch-protection change, image publication or deployment is
performed just by creating this foundation. Main-only signed/scanned image release,
SBOM/provenance, staging smoke/E2E and approved promotion are the next delivery
phase; Kubernetes/ELK remain later work, not prerequisites to writing business code.

## Container sources

Backend Dockerfile consumes an already verified executable JAR, for example:

```bash
docker build -f backend/Dockerfile \
  --build-arg JAR_FILE=backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar \
  -t labsphere/equipment:dev .
docker build -f frontend/Dockerfile -t labsphere/frontend:dev .
```

Base images are digest-pinned and runtime users non-root. Run with read-only root,
no-new-privileges, dropped capabilities and /tmp tmpfs; publish development ports
only on loopback. These Dockerfiles are source preparation, not evidence of an
image build/scan/deployment. Production ingress/TLS and application Compose remain
to be added. Do not expose the seven backend ports publicly.

## Immediate delivery order

1. Validate/review this foundation and get actual CI passing in GitHub.
2. Complete main protection, review ownership and Jira-GitHub automation.
3. Implement Keycloak SPA login, real gateway routing and a narrow equipment API
   with Flyway/PostgreSQL integration/security tests.
4. Add a French equipment register/create/detail vertical slice, then life record.
5. Add container build/scan/sign/publish and staging promotion from main, then
   the remaining domain slices and observability as documented.

Keep S0 open until all outstanding acceptance scopes are met. Cloud operator work may be
Done independently while Terraform, CI, local portability and integration remain.
Every task must have a new docs/journal Markdown entry with actual validation.

See the [15 October progress report](docs/reports/2026-10-15-project-progress.md)
for the evidence-backed work-so-far summary and remaining delivery gaps.
