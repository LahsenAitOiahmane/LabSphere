# PR #48 backend review

Review date 2026-11-08 (Africa/Casablanca). [PR #48](https://github.com/LahsenAitOiahmane/LabSphere/pull/48) was squash merged as `b6f66635397e4e83f81207240880b9ae8870742a`.

## What landed

| Module | Jira | Implementation and references |
| --- | --- | --- |
| Maintenance | SCRUM-82, SCRUM-83 | Preventive plans and deadline records, intervention workflow, provider directory, role and pole checks, versioned writes, audit and outbox. [Service guide](../../backend/maintenance-service/README.md), [OpenAPI](../../backend/maintenance-service/src/main/resources/openapi/maintenance-api.yaml) |
| Calibration | SCRUM-85, SCRUM-86, SCRUM-87 | Plans, measurement and conformity calculations, Quality decisions, non-conformities and corrective actions, calibration-based equipment status, audit and outbox. [Service guide](../../backend/calibration-service/README.md), [OpenAPI](../../backend/calibration-service/src/main/resources/openapi/calibration-api.yaml) |

The merged diff contains 88 changed files, all in these two backend modules. Each service has a README, an OpenAPI contract, a Flyway migration and tests. All 88 added or modified files were checked for zero bytes and whitespace-only content. No empty files were found. The merge did not include an entry under `docs/` or a task journal. This review adds the central reference.

The [exact merge CI](https://github.com/LahsenAitOiahmane/LabSphere/actions/runs/42505189557) passed Backend quality, Frontend quality, Platform safety and Secret scan. Backend quality ran Maven verification, embedded PostgreSQL integration tests, coverage gates and vulnerability checks. This review inspected the merged diff, runtime configuration, and selected workflows and integration boundaries.

## Azure outcome

The VM built all eight images tagged `b6f6663` and recorded eight passing image scans. Candidate startup failed and the controller restored `315bad3`. The exact candidate Compose manifest lacks the JDBC and equipment URLs and the database secret mounts for both services. Read-only PostgreSQL metadata showed no tables in either new service schema, so the migrations have not landed. The controller emits a generic failure marker and the candidate containers had already been replaced when inspected. The missing wiring is a confirmed deployment defect, while the original container error was not recovered.

At 18:43 Casablanca time, the previous release had all 12 containers healthy again and the public health feed reported all 12 up. The five Jira stories remain In Review. [Public health](https://172.208.106.244/health), [deployment journal](../journal/2026-11-08-review-pr48-maintenance-calibration.md).

## Findings before acceptance on Azure

1. **P1 · The Azure runtime is missing configuration for both database-backed services.** The delivery manifest provides a PostgreSQL JDBC URL, database user, configtree directory and Compose secret only for equipment. The two new services fall back to `localhost:15432` inside their own containers. Their Flyway migrations need the internal `postgres:5432` address and their dedicated schema credentials. The equipment clients also default to `localhost:8082` and need the internal `equipment-service:8080` address. Both secret files exist on the VM, but presence on disk does not mount them into these containers. Review and install the updated delivery controller through the [delivery runbook](../../infra/delivery/README.md). [Manifest](../../infra/delivery/delivery.py#L167), [maintenance settings](../../backend/maintenance-service/src/main/resources/application.yaml), [calibration settings](../../backend/calibration-service/src/main/resources/application.yaml).
2. **P1 · The public gateway has no routes for these APIs.** The existing bounded proxy lists equipment routes only. Frontend integration needs explicit authenticated routes to the private service origins, preserving `Authorization`, `If-Match`, `Idempotency-Key`, `ETag` and `Location` where used. Prove an authenticated request reaches the intended service and test out-of-pole and anonymous denials. [Current route list](../../backend/api-gateway/src/main/java/com/labsphere/gateway/EquipmentProxy.java#L38).
3. **P2 · SCRUM-87 is only partly implemented.** The evaluator uses calibration deadlines, conformity and non-conformities. The critical equipment breakdown case in Jira cannot turn the light red through this code because maintenance facts never reach it. Connect the maintenance signal and verify both the critical-breakdown case and the exact 30-day boundary. [Evaluator](../../backend/calibration-service/src/main/java/com/labsphere/calibration/domain/TrafficLight.java#L35), [SCRUM-87](https://lahsenaitoihmane.atlassian.net/browse/SCRUM-87).
4. **P2 · Verify separation of duties in the maintenance workflow.** A manager can resolve an intervention assigned to another person, then validate it themselves. `requireWorker` permits the manager to resolve, and `validate` compares the approver with the assignee. If approval must be independent of the person who performed the work, persist the resolver and enforce that rule with a regression test. [Resolve and validate](../../backend/maintenance-service/src/main/java/com/labsphere/maintenance/application/InterventionService.java#L109).

Deadline jobs write records and outbox events. Delivering notifications or consuming parts events requires the RabbitMQ publisher and consumers. The calibration submission stores a certificate document ID and the decision includes a content integrity hash. An end-to-end test must still prove that the referenced PDF exists and can be accessed with the correct permissions. These are follow-ups for SCRUM-82 and SCRUM-86.

## Local and deployment verification

- Use [the local dependencies guide](../../infra/local/README.md) to initialize isolated credentials and PostgreSQL. The default host ports for the two Java applications are 8083 and 8084. Start equipment on 8082 for the equipment lookup and use a local Keycloak token. The individual guides list each service's environment settings. Keep VM credentials and data separate from local development.
- Run `./mvnw -B -ntp -pl backend/maintenance-service,backend/calibration-service -am verify` from a shell with Java 21. On Windows PowerShell use `.\mvnw.cmd` in place of `./mvnw` and quote the comma-separated module argument.
- Before release acceptance, confirm the deployed SHA, both migrations under their intended schemas, per-service readiness, and authenticated requests through the gateway. Test plan creation, intervention state changes, calibration entry and a Quality decision with disposable data. The existing health dashboard reports container health and cannot establish which backend revision is running.
