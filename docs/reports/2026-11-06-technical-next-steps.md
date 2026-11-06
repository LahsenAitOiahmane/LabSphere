# Technical next steps after synchronizing developer branches

Prepared 2026-11-06, Africa/Casablanca. Baseline: accepted main
905e6167745fa635dfbc9fa193c4506205fcd4a6, including merged PR46.
This is a source-backed implementation plan, not a claim that the listed work
is already implemented or deployed. Current live VM verification remains blocked
by an SSH timeout; confirm Azure power state/current IP before runtime acceptance.

## Current implementation boundary

| Area | Existing implementation | Remaining work |
| --- | --- | --- |
| Equipment | Real CRUD/search/reference APIs, PostgreSQL migration, role/pole rules, price masking, optimistic locking, idempotency, audit/outbox writes, React screens | Equipment history view and integration with later domains |
| Gateway | Bounded equipment/reference relay, shared JWT security and CORS foundation | Routes/contracts and authorization/failure tests for additional real APIs; SCRUM-76 remains In Progress |
| Audit | Equipment transaction writes and immutable-mutation triggers already exist | Authorized read/search/history API, UI, wider-domain coverage and privilege review; SCRUM-81 remains In Progress |
| Maintenance, calibration, stock, document, notification | Five bootstrapped modules with application/configuration/tests/package structure | Business models, migrations, persistence, endpoints/events and connected UI; bootstrap health is not feature completion |
| VM delivery | Main-only tested/scanned container build and health-gated deployment | Explicit database/broker/storage runtime configuration for newly implemented services |
| Azure infrastructure | Existing manually provisioned VM/network/storage/identities and operational runbooks | Terraform inventory/state/import/review under SCRUM-113; no Terraform source found under infra |

Inspected source: EquipmentProxy.java, JdbcEquipmentStore.java,
V1__equipment_register.sql, frontend/src/App.tsx, the five domain module inventories,
infra/compose/postgres/init.sh and infra/delivery/delivery.py. These observations
concern this baseline; they do not rule out unpublished work on teammates' PCs.

## Priority 1 — Prepare runtime configuration as each domain is implemented

Immediate baseline prerequisite found during these checks: patch the frontend
runtime's musl-utils1.2.6-r2 High CVE-2026-107891 to the signed fixed1.2.6-r3
package line (SCRUM-127). A limited frontend/Dockerfile patch is being prepared for owner
review with the full unchanged image scan. Developer branches still match the
currently accepted main; a new patch is not silently installed on their branches.
See [security-fix journal](../journal/2026-11-06-fix-frontend-musl-runtime.md) and
[Alpine's fixed-package record](https://security.alpinelinux.org/vuln/CVE-2026-107891).

Owner/platform work, coordinated with the next developer PR. Do this before
accepting a new service's functional Azure deployment, alongside local coding.

Current `manifest()` and `operator_manifest()` in infra/delivery/delivery.py mount
only equipment_db_password and configure only equipment's PostgreSQL connection
and its gateway upstream. All backends get the common OIDC configuration. Merely
adding Java code to another module does not supply its missing runtime dependencies.

Required changes:

- Add a fixed reviewed service-configuration map for the next domain's JDBC URL,
  dedicated svc_<domain> user/schema and only its own secret mount. Existing
  PostgreSQL bootstrap defines separate users/schemas; verify actual retained VM
  state rather than replaying init scripts or recreating the database volume.
- Add required internal RabbitMQ settings/credentials only to services that use
  messaging. Document exchanges, routing keys, delivery/retry behavior and ownership.
- For document-service, implement the accepted Azure Blob adapter and managed
  identity authorization, with suitable local developer credentials. No storage
  account key, VM identity reuse on laptops or credential in frontend bundles.
- Preserve fixed internal endpoints, loopback-only app ports, secret files outside
  Git, read-only mounts, normal image scans, readiness checks and rollback. Do not
  turn operator runtime JSON into an arbitrary command/URL/secret-mount interface.
- Update backend application.yaml, delivery configuration/allowlist tests and
  local runbooks together. Verify local startup and actual Azure service-to-service
  database/messaging/storage access after owner review; container liveness alone
  is insufficient. Operator controller installation remains a reviewed root action.

This extends the existing delivery path; there is no requirement to replace its
working main-only CI/CD or introduce Kubernetes to implement the next feature.

## Priority 2 — Finish the active gateway and audit work

**Sultan — SCRUM-76:** complete the gateway story against its actual acceptance
criteria. Existing equipment relay stays supported. Define OpenAPI routes for the
next implemented service, bounded payloads/timeouts, allowed forwarded headers,
JWT audience/role handling and consistent401/403/404/502 behavior. Test forged
headers, expired/wrong-audience tokens, permission failures and unavailable upstream.
Do not expose raw service admin/Actuator endpoints or a caller-controlled proxy URL.

**Mohamed — SCRUM-81:** extend the existing audit implementation rather than
creating a second conflicting equipment audit store. Define read/pagination/filter
contracts and actor/time/action/before/after presentation. Enforce pole/role checks
and purchase-price redaction in historical values too. Review runtime versus
migration ownership so the application cannot bypass append-only protections by
changing schema/triggers. Test permitted append/read and forbidden mutation, plus
authorization and redaction. This privilege hardening is a proposed review/change,
not an assertion that those checks were executed in this planning task.

**Sultan — SCRUM-84:** build an authorized equipment timeline using available audit
events, then maintenance/calibration records as their contracts arrive. Provide
pagination, useful empty/error states and role-aware UI. Keep ownership of each
domain's authoritative records clear; do not query another service's DB directly.

## Priority 3 — Deliver the next complete business workflows

| Owner / existing Jira work | Concrete code deliverable |
| --- | --- |
| Anas — SCRUM-82/83 | Maintenance plans and corrective interventions: domain/status rules, Flyway migrations, scoped APIs, persistence, due-date processing, linked equipment IDs and frontend forms; predictable tests for time-based alerts |
| Mohamed — SCRUM-85/86/87 | Calibration measurements and approved tolerance/conformity rules, quality decision workflow, certificate generation and unified status behavior; test business boundaries against approved CAC requirements |
| Mohamed — SCRUM-90/91 | Transactional stock movements/balances, concurrency-safe deductions and intervention-linked events/low-stock alerts |
| Mohamed — SCRUM-92 | Authorized upload/download/version metadata and Azure Blob adapter; file limits/type validation and equipment/pole scope; test failures and denied cross-pole access |
| Mohamed — SCRUM-94 | Real notification consumers/scheduling and delivery tracking; configured mail provider, retries and duplicate-safe processing, using test mail infrastructure before real recipients |
| Sultan — SCRUM-100/102 | Connected frontend screens, real critical-path Playwright coverage, OpenAPI and developer/user documentation as each vertical slice lands |

This table reflects current Jira assignments, not a redistribution or proof that
all tasks should be developed simultaneously. Start with maintenance and the
gateway/audit dependencies, then integrate the other domains in reviewed slices.
Each slice needs its API/event contract, schema migration, role/pole rules, tests,
local setup, frontend connection and actual Azure acceptance before Done.

## Priority 4 — Implement reliable event delivery

Equipment currently inserts outbox rows; no Java outbox publisher or notification
consumer was found. Persisting those rows does not establish RabbitMQ delivery.
Coordinate publisher/consumer contracts with SCRUM-91/94 and maintenance alerts.

- Add a bounded claim/batch publisher, broker confirmations and retry handling;
  update publication state only after confirmed acceptance, with recovery after
  process/broker failures.
- Consumers must handle duplicate delivery and acknowledge only after successful
  processing. Define dead-letter/retry policy and operational visibility.
- Test broker unavailable, crash between confirmation/state update, redelivery,
  duplicate processing and poison messages. Aim for idempotent business outcomes;
  do not promise end-to-end exactly-once delivery from a queue alone.

Reference: [RabbitMQ confirmations and acknowledgements](https://www.rabbitmq.com/docs/confirms).

## Priority 5 — Complete the platform management work

**Lahsen — SCRUM-113:** inventory existing Azure resources and IDs, choose secure
Terraform state access, write/import configuration and inspect a plan with no
unintended deletes/replacements. Keep provider credentials out of source/state
exports and use reviewed least privilege. Current approved scope is preparation;
no Terraform apply or infrastructure recreation is performed by this task.

Before final production, **SCRUM-125** replaces provisional team/test accounts and
roles with CAC-approved real identities/poles and final authentication policy.
Add operational alerting/restore/release checks as acceptance criteria; the public
health register is intentionally limited container status, not full monitoring.

References for the planned access review:
[PostgreSQL privileges and ownership](https://www.postgresql.org/docs/current/ddl-priv.html),
[Azure Blob authorization with Entra ID](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory).

## Branch handoff to developers

All three remote developer branches now have the exact accepted main file tree.
Sultan and Anas have history-preserving merge commits; Mohamed fast-forwarded.
Main and branch access/merge policies were not changed.

Each developer first commits or safely stores their own local work, then fetches
and pulls their branch. Example for Sultan:

```bash
git fetch origin
git switch sultan
git pull --ff-only origin sultan
```

Use mohamed/anas for the corresponding account. If fast-forward is refused because
local unpublished commits diverge, preserve them and merge deliberately; do not
use reset --hard to make the warning disappear. After implementation: push own
branch, create linked PR, pass checks, owner reviews/merges main, normal Azure
delivery runs, and verify actual functionality before closing the story.

Branch cleanup evidence/recovery:
[task journal](../journal/2026-11-06-sync-developer-branches-and-clean-codex.md).
