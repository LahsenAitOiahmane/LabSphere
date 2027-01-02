# LabSphere

LabSphere is the French-first CAC-UCA laboratory platform for equipment,
maintenance, calibration/quality, stock, documents and notifications.
**This README is the starting point for every developer and coding agent.**

The Azure trial has ended; local development on Sultan's PC is the current target.
The `lahsen` branch contains unfinished Documents/Alerts/certificate/audit work.
Read the [current Sultan handoff](docs/handoff/2026-12-07-sultan-continuation.md)
for remaining coding, known integration gaps and validation commands. This
checkpoint has not passed final acceptance and is not ready for main.

| Entry point                                                                                  | Purpose                                                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [Development interface](https://172.208.106.244/)                                            | Shared Azure development preview, not production                               |
| [Platform health](https://172.208.106.244/health)                                            | Sanitized health of the 12 containers; not business/E2E validation             |
| [Jira project](https://lahsenaitoihmane.atlassian.net/jira/software/projects/SCRUM/boards/1) | Work assignments, acceptance criteria and evidence                             |
| [Team readiness report](https://lahsenaitoihmane.atlassian.net/wiki/spaces/SD/pages/425986)  | Dated Confluence checkpoints; latest section supersedes older observations     |
| [Guide utilisateur (français)](docs/guide-utilisateur/README.md)                             | Everyday use of each module and role, with screenshots                         |
| [Guide d'installation (français)](docs/guide-installation.md)                                | Whole application on one PC: start-all/stop-all, accounts, manual steps, fixes |
| [API documentation](docs/api/README.md)                                                      | Consolidated OpenAPI 3.1 contract behind the gateway, readable in a browser    |
| [Dossier de démonstration (soutenance)](docs/demo-soutenance.md)                             | Demo script by person, fallback plan and requirement → delivery → proof matrix |
| [Guide mobile](docs/mobile/README.md)                                                        | PWA, coque Capacitor et companion React Native, en local uniquement            |
| [Communication des microservices](docs/communication-microservices.md)                       | One container per service; every synchronous REST and asynchronous RabbitMQ link |
| [Dossier d'architecture C4](docs/architecture-c4.md)                                         | Context, containers and components, with known gaps between plan and code      |
| [DevSecOps (français)](docs/security/devsecops.md)                                           | Security practices in place, evidence and what is left                         |
| [Captures pour le rapport](docs/screenshots/README.md)                                       | SIEM, OWASP ZAP, local checks and CI screenshots                               |

## Contents

- [Current implementation and counts](#current-implementation-and-counts)
- [Repository map](#repository-map)
- [Microservices and responsibilities](#microservices-and-responsibilities)
- [Database and infrastructure dependencies](#database-and-infrastructure-dependencies)
- [Start developing on your own PC](#start-developing-on-your-own-pc)
- [Frontend developer guide](#frontend-developer-guide)
- [Backend and microservice developer guide](#backend-and-microservice-developer-guide)
- [Branches, pull requests and Azure delivery](#branches-pull-requests-and-azure-delivery)
- [Pipelines and quality checks](#pipelines-and-quality-checks)
- [Documentation reading order](#documentation-reading-order)
- [Instructions for coding agents](#instructions-for-coding-agents)
- [Limits and operations still to finish](#limits-and-operations-still-to-finish)

## Current implementation and counts

**Equipment register source increment (4 November 2026):** the working branch now
contains PostgreSQL/Flyway persistence, equipment CRUD/archive, generated codes,
scoped paginated search, pole/type catalogs and transactional audit/outbox storage.
The browser journey now connects React, Keycloak PKCE and the equipment gateway
routes. See [the step-by-step team demo](docs/equipment-demo.md).
See [equipment-service guide](backend/equipment-service/README.md) and its OpenAPI
contract for exact scope, setup and remaining integration. This source change is
not evidence of an Azure deployment. The dated baseline below predates this work;
its statements about equipment being only a skeleton are historical.

Verified development baseline: **17 October 2026**, Africa/Casablanca. PR23/main
`7232386` was automatically built, scanned and deployed on the existing VM.
This is a dated checkpoint, not a permanently pinned latest release.

| What we count                           |  Count | What it includes                                                   |
| --------------------------------------- | -----: | ------------------------------------------------------------------ |
| Business microservices                  |  **6** | equipment, maintenance, calibration, stock, document, notification |
| Executable backend services             |  **7** | The six business services plus api-gateway                         |
| Maven modules                           |  **8** | Seven executables plus the platform-security library               |
| Application containers on Azure         |  **8** | Seven backend services plus frontend                               |
| Dependency containers on Azure          |  **4** | PostgreSQL, RabbitMQ, Redis, Keycloak                              |
| Long-running Docker containers on Azure | **12** | Eight applications + four dependencies                             |
| Committed GitHub Actions workflows      |  **2** | CI, PR metadata                                                    |
| Required jobs within CI                 |  **4** | Backend quality, Frontend quality, Platform safety, Secret scan    |
| Separate VM delivery pipeline           |  **1** | Main-only build/test/scan/deploy controlled by systemd             |

These are different units: four jobs are not four workflow files. The unused
conditional CodeQL workflow was removed at the owner's request on November4;
Semgrep CE remains the active SAST gate. Historical skipped runs are not passes.
Dependabot update
runs and temporary build/scanner containers are not additional application
services. The host Nginx HTTPS edge is **not another Docker container**. Azure Blob
Storage is a managed Azure service, **not a thirteenth container**.

Current source: **Java 21 / Spring Boot 4.1.3**, Maven wrapper; **React 19 /
TypeScript / Vite**, CSS, IBM Plex Sans and Satoshi display headings; Docker
Compose on Ubuntu 24.04 Azure VM.
Exact dependency versions and security overrides live in [pom.xml](pom.xml),
[frontend/package.json](frontend/package.json) and the committed lockfile.
Azure/Blob and Boot 4 supersede older OCI/MinIO/Boot3 proposals:
[ADR-002](docs/adr/0002-azure-and-blob-storage.md),
[ADR-003](docs/adr/0003-spring-boot-4-java-21.md).

Implemented: protected team branches, quality/security CI, isolated laptop
dependencies, secured backend bootstraps, frontend shell, HTTPS/health interface
and automatic accepted-main delivery. Still feature work: business CRUD,
service-owned migrations/adapters, actual gateway domain routes, SPA OIDC login,
events and complete user journeys. There is no installed AKS/SonarQube or
signed production-promotion pipeline to infer from the strategy documents. ELK and
its SIEM rules run on a laptop only: see [local SIEM](infra/observability/README.md).
So do the E2E, OWASP ZAP, k6, SBOM, signing and backup/restore checks: see
[local security checks](infra/security/README.md).

## Repository map

The tree covers maintained source/configuration folders. Repeated service source
trees follow the equipment example; generated/private folders are listed below
separately and must not be committed.

```text
LabSphere/
├── README.md                         Start here: architecture and developer workflow
├── AGENTS.md                         Local agent rules, including mandatory task journals
├── LICENSE                           Repository licence
├── pom.xml                           Parent Maven reactor, versions and quality gates
├── mvnw / mvnw.cmd                   Linux/macOS / Windows Maven entry points
├── .mvn/wrapper/                    Checksum-pinned Maven distribution settings
├── .github/
│   ├── workflows/                   ci.yml, pr-metadata.yml
│   ├── CODEOWNERS                   Routes review to Lahsen; not access enforcement alone
│   ├── dependabot.yml               Dependency-update configuration
│   ├── main-branch-protection.json  Documented protection payload; live server rules govern
│   └── pull_request_template.md     Change, validation, Jira and rollback checklist
├── backend/
│   ├── Dockerfile                   Runtime image for an already verified executable JAR
│   ├── platform-security/           Shared JWT/security library and negative tests
│   ├── api-gateway/                 Secured entry point; domain routing remains to implement
│   ├── equipment-service/
│   │   ├── pom.xml                  Service dependencies and executable packaging
│   │   └── src/
│   │       ├── main/java/com/labsphere/equipment/
│   │       │   ├── EquipmentApplication.java
│   │       │   ├── domain/          Domain-package scaffolding; add business rules here
│   │       │   ├── application/     Use-case/port scaffolding
│   │       │   └── adapter/
│   │       │       ├── in/web/      HTTP-adapter scaffolding
│   │       │       └── out/persistence/  Persistence-adapter scaffolding
│   │       ├── main/resources/      application.yaml; future owner migrations
│   │       └── test/java/           Service bootstrap/security tests; add feature tests
│   ├── maintenance-service/         Same source layout, maintenance boundary
│   ├── calibration-service/         Same source layout, calibration/quality boundary
│   ├── stock-service/               Same source layout, stock boundary
│   ├── document-service/            Same source layout, document/Blob boundary
│   └── notification-service/        Same source layout, alerts/delivery boundary
├── frontend/
│   ├── src/
│   │   ├── main.tsx                 React entry point and font/style imports
│   │   ├── App.tsx / App.test.tsx   Shell, module selection, health navigation and tests
│   │   ├── HealthPage.tsx           /health UI and its component tests
│   │   ├── health.ts                Fixed-list status/freshness parser and tests
│   │   ├── styles.css              Existing lab theme and responsive layout
│   │   ├── i18n/                   French UI strings (fr.ts)
│   │   └── test/                   Shared Testing Library/Vitest setup
│   ├── index.html                  SPA document
│   ├── package.json / package-lock.json  Commands and locked dependencies
│   ├── vite.config.ts              Vite/Vitest and frontend coverage scope
│   ├── tsconfig.json / eslint.config.js  TypeScript/lint configuration
│   └── Dockerfile / nginx.conf     Nonroot frontend container and SPA serving
├── build-config/
│   ├── README.md                   Coverage/runtime-scan policies and local commands
│   ├── checkstyle.xml              Shared Java style rules
│   ├── verify_*.py / test_*.py     Coverage, archive scan and PR-metadata safeguards
│   ├── run_sast.py                 Pinned offline Semgrep CE runner
│   └── security/
│       ├── rules.json / README.md  Repository-owned blocking SAST rules and policy
│       └── fixtures/               Positive, negative and malformed engine test inputs
├── infra/
│   ├── local/                      Laptop-only helper, Compose, example ports and tests
│   ├── compose/
│   │   ├── compose.yaml            Private Azure VM dependency stack; operator only
│   │   ├── postgres/               First-empty-volume database/schema initialization
│   │   ├── keycloak/               Entrypoint and realm/client/role import
│   │   ├── rabbitmq/               Secret-aware RabbitMQ entrypoint
│   │   └── redis/                  Secret-aware Redis entrypoint
│   ├── delivery/                   Fixed main-only VM controller, image build, units/tests
│   ├── edge/                       Host Nginx HTTPS, sanitized health, renewal, tests/runbook
│   ├── observability/              Laptop-only ELK stack, SIEM rules, attack simulation and tests
│   ├── security/                   Laptop-only scans, SBOM, E2E, ZAP, k6 and encrypted backup/restore
│   ├── identity/                   Azure public PKCE login, private MFA setup, operator profile/runbook
│   ├── scripts/                    VM bootstrap, dependencies, Blob checks and backup tools
│   └── systemd/                    PostgreSQL backup service/timer templates
└── docs/
    ├── RESUME_CAHIER_DES_CHARGES.md Product requirements summary
    ├── CAC-UCA_Base_de_donnees_et_UML.md  Intended data model and UML
    ├── adr/                        Accepted architecture decisions/supersession rules
    ├── strategy/                   Eight detailed design/implementation strategy documents
    ├── github/                     Branch access and Jira/GitHub integration policy
    ├── azure/                      Blob, budget and PostgreSQL backup runbooks
    ├── reports/                    Dated readiness/progress reports and Jira evidence index
    ├── reviews/                    Revision-specific code findings and developer feedback
    └── journal/                    Per-task commands, actual results, failures and next steps
```

Root dotfiles also matter: `.editorconfig`/`.gitattributes` control editor/line
endings; `.prettierrc.json`/`.prettierignore` formatting; `.gitignore` private and
generated exclusions; `.dockerignore` image build context; `.gitleaks.toml` secret
scan configuration. `AGENTS.md` may be supplied locally rather than tracked.

Generated/private folders are **not source**: `.git/` is Git metadata; `.tools/`
local tooling; `.labsphere-local/` private laptop runtime credentials; root/service
`target/` Maven artifacts; frontend `node_modules/`, `dist/`, `coverage/` and
`*.tsbuildinfo` generated dependencies/build/test output. Never read or upload
private secret caches just to understand the project, and never commit them.

## Microservices and responsibilities

These are the intended ownership boundaries. Each executable currently has a
secured Spring Boot bootstrap, health probes and tests; the table does **not**
claim the complete business functionality is already implemented.

| Module / executable  | Default local port | Ownership to implement                                                           | Database schema / login         |
| -------------------- | -----------------: | -------------------------------------------------------------------------------- | ------------------------------- |
| api-gateway          |               8080 | API entry point, routing, safe identity propagation and CORS; no domain database | None                            |
| equipment-service    |               8082 | Equipment register, identity, location, life record, import/QR                   | equipment / svc_equipment       |
| maintenance-service  |               8083 | Preventive plans, interventions, providers and part-use facts                    | maintenance / svc_maintenance   |
| calibration-service  |               8084 | Calibration, standards, measurements, conformity and quality/NC                  | calibration / svc_calibration   |
| stock-service        |               8085 | Products, lots, immutable movements, inventory and purchasing                    | stock / svc_stock               |
| document-service     |               8086 | Document metadata/versions, validation, hashes and Azure Blob adapter            | document / svc_document         |
| notification-service |               8087 | Alerts, templates, preferences, retry/deduplication and delivery                 | notification / svc_notification |

`platform-security` is the eighth Maven module, a **library with no server port or
container**. It validates JWT signature/issuer/expiry/audience and maps the five
known realm roles: DIRECTEUR, QUALITE, RESPONSABLE_POLE, TECHNICIEN, UTILISATEUR.
Every new feature must add its own narrower role/pole/resource authorization.
There is no standalone audit microservice in the current reactor.

Target flow: frontend -> gateway -> owning service; cross-service commands/queries
use explicit contracts, and RabbitMQ carries versioned facts when implemented.
Domain services must not query each other's schemas or share business entities
through platform-security. The current gateway does not yet have implemented
domain routes or a Spring Cloud Gateway dependency; do not assume routing works
because `/api/...` correctly rejects unauthenticated calls with 401.

See [pages and service contracts](docs/strategy/01-pages-and-microservices.md) and
[backend architecture](docs/strategy/06-backend-architecture.md). Their design goals
must be read together with the accepted ADRs and current source-status notes.

## Database and infrastructure dependencies

### PostgreSQL: one server, isolated service ownership

One PostgreSQL 16 container currently hosts:

- Database `cac`: six schemas matching the six business services, each owned by
  its own `svc_*` login. These roles are not superusers and cannot create databases
  or roles. No cross-schema grants or physical cross-service foreign keys.
- Database `keycloak`: separate identity data, owned by the `keycloak` login.
- Restricted `audit` schema in `cac`: future append-only audit work, not an
  implemented audit writer or unrestricted shared table area.

The initial schema/role creation is in
[infra/compose/postgres/init.sh](infra/compose/postgres/init.sh), shared by local
and VM stacks. It runs only on an **empty** PostgreSQL data volume. Editing it
does not migrate existing data. Business tables, JDBC/JPA adapters and Flyway
migrations still need to be added to the owning services. Use reviewed migrations
and expand/backfill/contract changes, never reset everyone's database to deploy.

For an equipment adapter, the local connection target would be
`jdbc:postgresql://localhost:15432/cac?currentSchema=equipment` with `svc_equipment`
and that laptop's private generated credential. This is a configuration target,
**not an already wired datasource**. Never use the PostgreSQL admin login in apps.

### Shared runtime dependencies

| Dependency         | Local default endpoint                          | Purpose and boundary                                                        |
| ------------------ | ----------------------------------------------- | --------------------------------------------------------------------------- |
| PostgreSQL 16      | 127.0.0.1:15432                                 | Owned schemas; persistent local data                                        |
| RabbitMQ 4         | AMQP 127.0.0.1:15673; UI http://localhost:15672 | Async events/queues as features add them; own persistent local data         |
| Redis 8            | 127.0.0.1:16379                                 | Authenticated disposable cache, not source of truth                         |
| Keycloak 26        | http://localhost:8081                           | Local realm `cac`, roles and PKCE client; no pre-created application users  |
| Azure Blob Storage | Managed Azure resource, not local Compose       | Document bytes; document-service owns metadata and its storage port/adapter |

The four dependency containers run independently on each developer's PC with
separate random credentials and volumes. They do not connect to the VM database.
`infra/local/` is for laptops; `infra/compose/` is for the VM operator. Never run
the disk bootstrap or copy `/srv/labsphere`/VM secrets onto a laptop.

Azure Blob is the accepted storage choice, not MinIO/S3. A VM-host managed-identity
smoke test passed, but the business document adapter is still pending. Local unit
tests can exercise a clearly identified test implementation of the storage port;
real Blob integration needs separately approved non-production access/networking.
The VM's managed identity is not a credential developers can reuse on their PCs.
See [ADR-002](docs/adr/0002-azure-and-blob-storage.md) and
[Blob runbook](docs/azure/blob-storage-setup.md).

## Start developing on your own PC

**Yes: every developer can edit, run, debug and test locally before pushing.**
You need no Azure admin role, VM SSH key or shared database password for ordinary
local development. Use your own branch and your own local dependency stack.

### 1. Install prerequisites and get your branch

- Git and authorized access to this private repository.
- Java 21 JDK (recommended and used by CI/containers); Maven wrapper is included.
- Node 24 (CI baseline). package.json accepts Node >=22.12; use the declared
  npm 11.21.0 when matching tooling, rather than changing the lockfile to bypass a
  local optional-peer resolver problem. Do not replace global tooling blindly.
- Python 3.12+ (helper uses the standard library, no pip install).
- Docker with a **local Linux-container engine** and Compose supporting `up --wait`
  and `config --format json`. Windows: Docker Desktop Linux engine, not Windows
  containers. macOS/ARM is not independently runtime-verified by our checkpoints.
- Several GiB of free RAM/disk: four dependency limits total about 4.75 GiB before
  Docker/OS/Java/frontend overhead. You do not have to start all seven backends.

```bash
git clone https://github.com/LahsenAitOiahmane/LabSphere.git
cd LabSphere
git fetch origin
git switch sultan
git merge origin/main
```

Replace `sultan` with **your assigned branch only**, shown in the branch table
below. If already cloned, start with `git status`, commit/stash your own work as
appropriate, then fetch/merge. Never use reset/force to discard work for a clean
looking branch. Same files can have different commit IDs when history is preserved.

### 2. Start only the four local dependencies

From the repository root, Windows PowerShell:

```powershell
py -3 infra/local/dev.py doctor
py -3 infra/local/dev.py up
```

Linux/macOS:

```bash
python3 infra/local/dev.py doctor
python3 infra/local/dev.py up
```

`up` generates missing private local credentials, validates configuration, starts
the four containers and checks actual functionality. Expect
`LOCAL_VERIFICATION_PASSED`; a timeout/configuration-only pass is not success.
Start Docker yourself if the engine is off. First image download can be slow;
inspect status and retry the same project without deleting secrets or volumes.

Local secrets live under ignored `.labsphere-local/labsphere-local/secrets/`.
Inspect a required local credential privately, never print/paste it into chat,
logs, issues or commits. Do not delete secrets while retaining database volumes.
See [the full laptop setup guide](infra/local/README.md) for safe ports/lifecycle.

### 3. Build and start the backend you need

In another terminal at the repository root, Windows PowerShell:

```powershell
.\mvnw.cmd -B -ntp clean verify
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

Linux/macOS:

```bash
bash ./mvnw -B -ntp clean verify
java -jar backend/equipment-service/target/equipment-service-0.1.0-SNAPSHOT.jar --server.address=127.0.0.1
```

Open http://localhost:8082/actuator/health. Substitute the appropriate service JAR
and its port from the service table; one terminal/process per running service.
Start gateway using `backend/api-gateway/target/api-gateway-0.1.0-SNAPSHOT.jar`
if your task needs it. Root verify builds the whole reactor including the shared
library; no global Maven install or reactor-wide spring-boot:run is required.

Default `OIDC_ISSUER_URI` is `http://localhost:8081/realms/cac`, audience
`labsphere-api`. Keep local Keycloak running and the issuer consistent with JWTs.
There is no permit-all development profile. A 401 for no-token calls is expected;
real user creation, audience mapping and end-to-end SPA login are separate work.
Mocked decoder tests are not proof real Keycloak sign-in works.

### 4. Start the frontend

In another terminal:

```powershell
Set-Location frontend
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --strictPort
```

Linux/macOS: `cd frontend`, then `npm ci --ignore-scripts` and
`npm run dev -- --strictPort`. Open **http://localhost:5173**. Strict port mode
avoids silently switching away from the local Keycloak client's 5173 redirect.
Vite binds to loopback; do not expose development servers on the LAN/Internet.

You now have local dependencies, your chosen backend(s) and the frontend running
on **your PC**. Stopping the Azure VM does not stop this local stack. The shell
still states API/OIDC integration is pending: there is no automatic Vite `/api/`
proxy or completed domain gateway routing in the current config. Add the reviewed
local proxy/API contract when implementing that integration; do not silently use
the live Azure database or relax CORS/auth to make a screen appear functional.

Local `/health` can render but shows unknown without a local same-origin
`/health/status` collector. The host collector is deployed on Azure, not started
by Vite. Do not fake green values or mount a Docker socket into frontend code.

### 5. Verify, stop and resume safely

```powershell
py -3 infra/local/dev.py status
py -3 infra/local/dev.py verify
py -3 infra/local/dev.py down
py -3 infra/local/dev.py up
```

Linux/macOS substitute `python3`. `down` removes only this local project's
containers/network; named data volumes and credentials remain for `up`. There is
no prune/delete-volume shortcut. Optional non-secret ports are documented in
[infra/local/.env.example](infra/local/.env.example). Resolve port conflicts
without killing unknown processes or exposing dependency ports publicly.

Linux CI and an actual Windows Docker Desktop Linux-engine dependency startup
have passed. Native Windows Vitest workers have intermittent startup timeouts on
one workstation, tracked as [SCRUM-121](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-121).
Do not count a worker timeout as passing tests or lower coverage/disable antivirus.
Exact-source Linux CI passes; each teammate must validate their own laptop.

## Frontend developer guide

1. Read requirements, [page/service inventory](docs/strategy/01-pages-and-microservices.md)
   and [visual design](docs/strategy/05-frontend-design.md); check your Jira criteria.
   The 2026-11-10 increment is documented in the [UI redesign](docs/frontend/ui-redesign.md),
   [free component audit](docs/frontend/component-library-audit.md) and
   [Documents/Notifications mock scope](docs/frontend/documents-notifications-mocks.md)
   (historical: both screens now use the real document and notification services;
   fixtures remain only in explicit demo mode).
2. Start local dependencies/backend only when the task needs real integration.
   For isolated UI work, use explicit test fixtures; never present fixtures as
   real laboratory data, live KPIs or successful backend integration.
3. Work in `frontend/src/`; preserve the shell, accessibility, IBM Plex Sans,
   teal theme/logical CSS properties and French-first vocabulary. Put new copy in
   `src/i18n/fr.ts` as the feature grows. Add focused feature folders as needed;
   don't claim a routing/state/form library is installed before adding it.
4. Use a defined HTTP contract and relative `/api/` URLs in deployment. On Azure
   Nginx forwards that prefix to the gateway; gateway domain routes still need
   implementation. Define local development proxy and CORS deliberately.
5. Implement loading/empty/error/forbidden/retry states, keyboard focus and tests
   alongside the feature. UI role checks never replace backend authorization.
6. Run the checks below, inspect the screen at relevant sizes, commit only source
   and tests, and explain test/visual limitations in the PR and task journal.

From `frontend/`, PowerShell (Linux/macOS substitute `npm`):

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run format:check
npm.cmd test
npm.cmd run build
npm.cmd audit --audit-level=high
```

Use `npm.cmd run format` to fix formatting and `npm.cmd run test:watch` for local
iteration. Current coverage measures the shell, equipment register,
gateway/query/session layers, shared UI and motion primitives, and the maintenance,
calibration, stock, documents and notification screens, with 80%
lines/branches/functions/statements required. Extend coverage scope for new
production components instead of leaving them unmeasured. This is not a
whole-product E2E or accessibility certification.

The overview motion layer uses installed free libraries: GSAP, Motion, Anime.js,
Lenis and Lucide. React Router, Tailwind, shadcn/ui, TanStack Query, React Hook
Form, Zod, charts, Storybook and a Playwright test suite in strategy documents are
still proposals, not installed application dependencies. Choose additions with
compatibility, purpose, tests and owner review.

## Mobile (local extension)

This is an extension outside the original requirements, kept local for now.
Three channels share the same gateway and Keycloak client:
[PWA](docs/mobile/README.md) (`frontend/`), [Capacitor APK](mobile/capacitor/README.md)
and a read-first Expo companion (`mobile/react-native/`). See the
[installation guide](docs/mobile/installation-mobile.md), the local
[Keycloak admin guide](docs/mobile/keycloak-acces-admin.md) and
[proposed ADR-004](docs/adr/0004-mobile-delivery.md). Never expose internal
services to test on a phone: use `adb reverse` or the local network only.

## Backend and microservice developer guide

1. Select the **existing owning service** and read its Jira criteria, API/event
   contracts and [backend architecture](docs/strategy/06-backend-architecture.md).
   Creating a new microservice is not the default for a new endpoint.
2. Put pure business rules/entities in `domain`; use cases and ports in
   `application`; HTTP DTOs/controllers in `adapter/in/web`; persistence and other
   implementations in outbound adapters. Add `configuration`/messaging packages
   when needed. Current package-info scaffolding is not implemented business logic.
3. Add only compatible dependencies to that module's POM. Target Java 21/Boot 4;
   preserve security patch overrides until equivalent safe versions are verified.
   Don't downgrade the parent or import a Boot-incompatible Spring Cloud release.
4. Add the service-owned persistence dependency/datasource and Flyway setup when
   the feature requires it. Use only its own schema/login and private local secret.
   Never let controllers query other schemas or embed SQL/admin passwords.
5. Design `/api/v1` APIs with validation, bounded pagination, safe problem responses
   and tested conflicts. Add authorization for role **and pole/resource ownership**,
   including no-token/wrong-role/wrong-pole/IDOR negative cases. Do not disable JWT
   checks for development or leak stack traces/tokens in responses/logs.
6. For cross-service integration, define versioned events, transaction boundaries,
   outbox/idempotency/retry semantics and compatibility tests. These are design
   requirements to implement, not features already supplied by RabbitMQ being up.
7. Test business rules, HTTP/security boundaries and actual database/migration or
   queue/storage integration as appropriate. Testcontainers/contract/architecture
   tools require actual dependencies/config/tests if adopted; don't claim them
   just because the strategy recommends them.

Run the complete reactor gate from the repository root:

```powershell
.\mvnw.cmd -B -ntp clean verify
```

Linux/macOS: `bash ./mvnw -B -ntp clean verify`. Fix Java formatting with the
wrapper's `spotless:apply` goal. After committing production Java changes and
rebuilding matching reports, run the changed-line coverage guard described in
[build-config/README.md](build-config/README.md). CI requires at least 80% module
line coverage and 80% changed executable Java-line coverage; do not skip tests,
lower thresholds or broaden bootstrap exclusions to obtain green checks.

To run the gateway and the six services locally, one container each, start the
dependencies and then `python3 infra/local/apps.py --project labsphere-local-uca up`
([details](docs/communication-microservices.md)). To build a single image:

```bash
docker build -f backend/Dockerfile --build-arg MODULE=equipment-service -t labsphere/equipment-service:local .
docker build -f frontend/Dockerfile -t labsphere/frontend:local .
```

An image build alone does not start the app or configure networking/identity.
Use loopback-only ports and explicit container-reachable Keycloak/JWK settings
for any reviewed local container runtime; `localhost` inside a container means
that container, not the host. `infra/local/apps.py` already applies these rules;
native `java -jar` remains available for debugging. Do not execute the VM's root operator installer to run a local image.

New services require a separate reviewed change to the Maven reactor, tests,
delivery controller's fixed service inventory/manifest, resource limits, security,
health allowlists and documentation. Adding a folder alone does not make the
existing controller build or deploy it. Changing root-installed operator tools
also requires an explicit reviewed operator install; it is not auto-root code.

## Branches, pull requests and Azure delivery

### Who writes and who accepts

| GitHub account    | Personal branch | Allowed collaboration workflow                          |
| ----------------- | --------------- | ------------------------------------------------------- |
| Sultan-zd         | sultan          | Develop/test locally, push only this branch, PR to main |
| MAITO465          | mohamed         | Develop/test locally, push only this branch, PR to main |
| 4n4s2l2rn         | anas            | Develop/test locally, push only this branch, PR to main |
| LahsenAitOiahmane | lahsen          | Controls all branches; sole main PR acceptor/merger     |

Main is readable/pullable by the team, but teammates cannot push or merge to it.
Even the owner uses a PR and keeps required checks. No teammate approval is
required on Lahsen's own PR: GitHub disallows author self-approval, so the owner's
explicit merge is acceptance. CODEOWNERS routes review; actual GitHub server
rules enforce writing/merging rights. No force-push or branch deletion.
The verified Dependabot app alone has its approved `dependabot/**` exception;
it cannot write main/human branches or grant a teammate merge rights.
See [the actual branch access policy](docs/github/branch-access-policy.md).

Before a feature, fetch/merge latest main into your own branch. Branches naturally
diverge during development; they must **not** be automatically reset to main.
The owner may perform safe synchronization after reviewing differences. Equal
file trees do not require discarding history to force identical commit IDs.

### What a developer submits

After local tests and reviewing the diff, example for Sultan:

```bash
git status
git diff
git add frontend/src/MyFeature.tsx frontend/src/MyFeature.test.tsx
git add docs/journal/YYYY-MM-DD-my-feature.md
git commit -m "feat(frontend): SCRUM-123 add the assigned feature"
git push origin sultan
```

Paths and SCRUM-123 are **examples**, not existing files or assigned tickets.
Use your real files/issue and assigned branch. Stage deliberately; no blanket
upload of local config, credentials, database dumps, build output or dependency
folders. Open a PR **to main**, include a real `SCRUM-n` key in the title, describe
behavior/tests/screenshots/contract changes/rollback and wait for Lahsen.

Nobody can see uncommitted local work through GitHub. After pushing, the branch
diff/PR contains the actual code, tests and docs; CI validates that revision, Jira
links the issue key, and Lahsen reviews the changes. A statement that it works on
one PC is not sufficient acceptance. Never ask a developer for private PC/VM secrets
to review their feature. See [the PR template](.github/pull_request_template.md).

### What happens after Lahsen merges

```text
Developer PC: edit -> run/test locally -> push PERSONAL branch -> open PR
                                      |
                       hosted CI + Lahsen's review/acceptance
                                      |
                                merge to main
                                      |
                 hosted CI succeeds on that exact main revision
                                      |
          VM timer pulls main -> builds/tests -> scans all 8 images
                                      |
                 health-gated rollout -> HTTPS shows new version
```

This automatic path is implemented and has been verified end-to-end. The fixed
VM controller polls about two minutes after each completed check plus jitter;
CI/build/scan takes additional time, and rapid merges may be coalesced. A pending,
failed or skipped main CI is not deployable. Build/scan failures retain the old
release; health failure attempts rollback. Don't overwrite the VM by SSH/manual
file copying, and don't expect a personal-branch push to alter the shared website.

The current target is `vm-labsphere-dev-01`, resource group `rg-labsphere-dev`,
**development**, not a finished production environment. A future isolated
production environment/promotion is separate work. The host Nginx HTTPS edge
forwards to private stable frontend/gateway ports; raw internal services stay
private. Only the sanitized health document is public, not raw Actuator/admin.
VM auto-shutdown at 23:00 Morocco time stops builds/website until startup.

Read [delivery internals and rollback](infra/delivery/README.md) and
[HTTPS, health and renewal](infra/edge/README.md). There is no generic privileged
GitHub self-hosted runner and no VM SSH key in Actions. Operators maintain the
private read-only repository credential; developers do not need it.

If main's CI is green but the site is old, inspect the VM delivery timer,
controller journal and recorded release SHA; `/health` reports service health,
not the deployed Git revision. A failed image scan intentionally keeps the old
release running. See the [November4 diagnosis and team-change checkpoint](docs/reports/2026-11-04-delivery-and-team-changes.md).
The [frontend runtime repair journal](docs/journal/2026-11-04-fix-frontend-runtime-image.md)
records the follow-up full-image scan and hardened HTTP/asset checks; passing
source tests alone does not demonstrate a deployed release.

## Pipelines and quality checks

### Workflow files versus the VM pipeline

| Name                            | Source                                                                         | Trigger and purpose                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| **CI**                          | [.github/workflows/ci.yml](.github/workflows/ci.yml)                           | Push to main/personal branches, PR to main, merge group or manual dispatch; four quality/security jobs                      |
| **PR metadata**                 | [.github/workflows/pr-metadata.yml](.github/workflows/pr-metadata.yml)         | PR lifecycle/title updates; `Jira linkage` job validates SCRUM title syntax, with scoped verified Dependabot exception      |
| **Main-only Azure VM delivery** | [infra/delivery/delivery.py](infra/delivery/delivery.py) and its systemd units | VM polls accepted main and successful exact-main push CI, builds/tests/scans 8 images, deploys and health-checks/rolls back |

Thus **2 Actions workflow definitions +1 separate delivery pipeline**. Both
Actions definitions execute active validation. The previously conditional CodeQL
workflow was deliberately removed; this does not remove Semgrep, Gitleaks,
Trivy or npm audit. Dependabot is configured dependency maintenance, not a third
hand-written workflow file.
Backup, health snapshot and certificate-renewal timers are operations jobs, not
additional code-build pipelines.

### Four required jobs inside CI

| Job                  | What it actually checks                                                                                                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend quality**  | Maven clean verify, tests, Spotless, Checkstyle, SpotBugs, JaCoCo 80%, changed executable Java-line 80%, Trivy dependency and packaged-runtime scans, complete executable JAR scan inventory |
| **Frontend quality** | Locked install, TypeScript, ESLint, Prettier, Vitest/80% coverage, production build and npm High/Critical audit gate                                                                         |
| **Platform safety**  | Backup/local/delivery/edge safeguards, shell and Compose validation, real pinned Nginx HTTP/TLS parsing, disposable dependency startup and persistence/isolation checks                      |
| **Secret scan**      | Gitleaks Git-history/checkout scan plus pinned offline Semgrep CE engine fixtures and complete-source blocking SAST scan                                                                     |

Main requires all four jobs, not only a successful frontend build. `Jira linkage`
is a separate metadata check, not a substitute for tests or proof an issue exists.
The live Jira integration uses SCRUM keys, not legacy CAC issue-key examples;
see [Jira/GitHub automation](docs/github/jira-github-automation.md).

Actions and runtime image bases are pinned; Dependabot proposes updates for
review, not automatic main merges. Trivy scans the VM-built images again before
rollout. Skipped checks are not passes. Semgrep CE is the active approved SAST
choice, not a SonarQube installation or CodeQL-equivalence claim. Signing/SBOM,
provenance, approved production promotion and full E2E/DAST are not supplied by
these current workflows; SBOM, a local signature, E2E and ZAP run on a laptop with
[infra/security/check.py](infra/security/README.md). See [coverage policy](build-config/README.md) and
[source-security policy](build-config/security/README.md).

## Documentation reading order

Read all repository-owned Markdown for context, but distinguish **requirements**,
**accepted decisions**, **proposed designs**, **runbooks** and **dated evidence**.
An old journal's successful observation is not a live status check; a proposal's
planned feature is not implemented because the Markdown exists.

| Order / question                         | Read here                                                                                                                                                                                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. What are we building?                 | [Requirements](docs/RESUME_CAHIER_DES_CHARGES.md), [data model/UML](docs/CAC-UCA_Base_de_donnees_et_UML.md)                                                                                                                                                                     |
| 2. What decisions supersede old plans?   | [ADR-002 Azure/Blob](docs/adr/0002-azure-and-blob-storage.md), [ADR-003 Boot 4/Java 21](docs/adr/0003-spring-boot-4-java-21.md)                                                                                                                                                 |
| 3. Where are the design documents?       | [Strategy index](docs/strategy/README.md) and all eight documents below                                                                                                                                                                                                         |
| 4. How do I run my own PC?               | [Local guide](infra/local/README.md), [safe port examples](infra/local/.env.example)                                                                                                                                                                                            |
| How do we test application roles?        | [Development accounts, role matrix and private first-login handoff](docs/development-accounts.md); these are provisional testing assignments, not final CAC identities                                                                                                          |
| How is the login screen customized?      | [Native LabSphere login theme](infra/identity/LOGIN-THEME.md), including local setup, Azure operator installation, tests and rollback                                                                                                                                           |
| 5. How do I collaborate safely?          | [Branch ownership](docs/github/branch-access-policy.md), [Jira integration](docs/github/jira-github-automation.md), [PR template](.github/pull_request_template.md)                                                                                                             |
| 6. What must pass?                       | [Build/coverage policy](build-config/README.md), [SAST policy](build-config/security/README.md), actual [.github/workflows](.github/workflows/)                                                                                                                                 |
| How do maintenance and calibration work? | [PR #48 backend review](docs/reviews/2026-11-08-pr48-backend-review.md), including service contracts, local verification and Azure integration gaps                                                                                                                             |
| How was the frontend redesigned?         | [UI redesign](docs/frontend/ui-redesign.md), [free component audit](docs/frontend/component-library-audit.md), [Documents/Notifications mock scope](docs/frontend/documents-notifications-mocks.md), [journal](docs/journal/2026-11-10-frontend-redesign-and-module-screens.md) |
| 7. How does Azure run?                   | [VM dependencies](infra/compose/README.md), [delivery](infra/delivery/README.md), [HTTPS/health](infra/edge/README.md)                                                                                                                                                          |
| 8. How are data/operations handled?      | [Blob](docs/azure/blob-storage-setup.md), [backups](docs/azure/postgres-backup-runbook.md), [budget alerts](docs/azure/budget-alerts-setup.md)                                                                                                                                  |
| 9. What was actually done?               | [Task journals](docs/journal/), [reports](docs/reports/), [Jira evidence index](docs/reports/2026-10-16-jira-evidence-index.md), latest Jira/Confluence checkpoint                                                                                                              |

The eight detailed strategies are:

1. [Pages and microservices](docs/strategy/01-pages-and-microservices.md)
2. [Container strategy](docs/strategy/02-container-strategy.md)
3. [Kubernetes strategy](docs/strategy/03-kubernetes-strategy.md)
4. [GitHub Actions and delivery strategy](docs/strategy/04-github-actions-and-delivery.md)
5. [Frontend design](docs/strategy/05-frontend-design.md)
6. [Backend architecture](docs/strategy/06-backend-architecture.md)
7. [Cloud-provider strategy](docs/strategy/07-cloud-provider-strategy.md)
8. [Platform tools and observability](docs/strategy/08-platform-tools-and-observability.md)

These strategy documents describe a target and may contain historical alternatives:
OCI/MinIO, old Boot versions, Traefik, extra frontend libraries, Kubernetes/ELK and
signed-tag production promotion must not override newer accepted decisions or be
reported as installed. Current commands/configuration and dated implementation
evidence establish what runs; product requirements still define what to build.
When sources disagree, flag the discrepancy and identify the superseding decision
before implementation, rather than silently deleting requirements or disabling gates.

## Instructions for coding agents

Give an agent this starting brief, followed by the developer's actual Jira task:

> Read README.md and AGENTS.md first. Inventory and read all repository-owned
> Markdown, following the documentation order above, including current ADRs and
> relevant journal history. Do not inspect private credentials, generated
> dependencies or runtime caches. Distinguish current implementation from historical
> proposals. Then inspect the actual source/config/tests for my Jira task and report
> its acceptance criteria, owning module, implementation plan and validation before
> editing. Preserve others' work and all security/coverage gates. Use only my
> assigned branch, never main or another developer's branch. Journal the task in a
> new docs/journal Markdown file, run relevant tests and submit a PR for Lahsen.
> Do not merge to main, force-push, expose internal services or deploy a branch.

List maintained tracked Markdown from the repository root:

```bash
git ls-files '*.md'
```

Also read applicable `AGENTS.md` instructions even if locally provided/ignored,
and any relevant untracked task documents explicitly supplied by the owner.
Read long documents in batches, do not claim a file is understood from its name.
Exclude `.git`, `.tools`, `.labsphere-local`, `node_modules`, generated output and
secret mounts; never recursively scrape every private `.md` under tool caches.
Before edits run `git status`; preserve dirty files. For every task create a new
`docs/journal/YYYY-MM-DD-short-task.md`, Africa/Casablanca date, recording commands
and purpose, actual versus user-reported/proposed execution, changes/cost, problems,
validation, rollback and next steps. Never log secrets or declare unverified work Done.

## Limits and operations still to finish

Feature developers can begin on the accepted foundation. The owner still reviews
PRs and maintains operations; onboarding does not remove those responsibilities.

- Authentication/user journeys, gateway domain routing, database/adapters,
  business events and frontend workflows remain assigned developer work.
- [SCRUM-113](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-113): adopt existing
  infrastructure into Terraform without destructive recreation; S0 not falsely closed.
- [SCRUM-118](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-118): 50 USD budget/
  alert creation and delivery not independently verified; alerts are not a cap.
- [SCRUM-119](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-119): narrow SSH
  sources safely; the supplied NSG screenshot still has broad source Any on TCP 22.
- [SCRUM-103](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-103): off-VM full
  recovery proof remains separate from a local PostgreSQL backup/restore check.
- [SCRUM-99](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-99): HTTPS is live,
  but broader public OIDC/DAST/hardening scope is unfinished. Don't use real sensitive
  laboratory data until those acceptance criteria and recovery policy are met.
- [SCRUM-121](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-121): native Windows
  test-worker startup issue; no fabricated local pass or weakened Linux CI gate.
- Keep certificate renewal, read-only repository credential expiry, patches,
  backups and disk capacity monitored. Auto-shutdown remains 23:00 Morocco time.

No new cloud subscription or paid tool is required merely to write local features.
Existing Azure resources/egress and GitHub runner/artifact usage can still bill.
