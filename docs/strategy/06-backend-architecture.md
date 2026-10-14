# Backend design and architecture

## Architectural style

Each service uses hexagonal architecture:

```text
inbound HTTP/event/schedule -> application use case -> domain model
                                   |                 |
                            outbound ports -> JPA, RabbitMQ, object store, mail
```

Packages are `domain`, `application`, `adapter/in/web`, `adapter/in/messaging`, `adapter/out/persistence`, `adapter/out/messaging`, and `configuration`. Domain code has no Spring/JPA dependency. Controllers map DTOs, invoke one use case and map results; repositories never appear in controllers.

## API rules

Prefix `/api/v1`, plural kebab-case resources, JSON UTF-8 and OpenAPI 3.1. GET is safe; POST creates/commands; PUT replaces; PATCH applies explicit allowed changes; DELETE archives. Return 201 + Location, 204 for successful empty mutations, 400 validation, 401 authentication, 403 authorization, 404 absence, 409 state/version conflict, 422 valid syntax but invalid business transition, 429 throttling.

Errors use `application/problem+json` with type, title, status, detail, instance, code, traceId and fieldErrors. Never expose stack/SQL. Lists define filters, stable sort and maximum page size. Cursor pagination is used for audit/timeline streams. Use ETag/version for updates and idempotency keys for retried commands.

## Domain and data

Aggregates protect invariants: Equipment; MaintenancePlan/Intervention; Calibration/NonConformity; Product/Lot/Inventory; Document; Alert. Use `BigDecimal` with explicit scale/rounding for money and measurement, `Instant` for audit time and `LocalDate` for laboratory dates. Server generates business codes transactionally.

One PostgreSQL database may host separate owner schemas initially. A service cannot query another schema. Flyway belongs to the owner service. Migrations are immutable and use expand/backfill/switch/contract. Production seed data is prohibited. Test every migration from empty DB and previous release.

Transactions end within one service. Cross-service flow is an idempotent saga/process, never distributed ACID. The outbox row commits with the aggregate; publisher confirms RabbitMQ delivery; consumers record inbox event IDs. Retry transient failures with bounded exponential backoff and jitter; permanent failures go to DLQ.

## Security and privacy

Keycloak issues OIDC JWTs. Gateway validates basic token integrity; every service validates issuer, audience, expiry and authorization again. Map roles centrally but enforce resource/pole ownership in use cases. MFA is required for Director and Quality. Test every endpoint for no-token, wrong-role and wrong-pole/IDOR.

Apply Bean Validation at boundaries and domain validation inside aggregates. Use parameterized JPA, output encoding, strict CORS, CSP/HSTS at edge, upload allowlist/content detection/size limit, optional ClamAV, short-lived object URLs and rate limiting. Never log tokens, passwords, document bytes or unnecessary personal data. Secrets come from vault/environment and have rotation owners.

Audit successful mutations and sensitive reads/exports. The append-only chain is periodically verified and exported to write-protected/object-lock storage. Define CNDP/Law 09-08 purpose, minimization, access and retention before production.

## Reliability and performance

Set connect/read/total timeouts; retry only idempotent transient operations. Resilience4j circuit breakers protect remote reads but do not hide business write failure. Bulkhead report generation and email. Cache reference data only with bounded TTL/invalidation. Avoid shared cache as truth.

Use Hikari pools sized against PostgreSQL capacity, indexes from real query plans, projections for lists, and no unbounded JPA relationships. Define p95 API under 500ms at 50 users and measure gateway plus each service. Long PDF/XLSX reports become jobs with status/download expiry.

## Observability

OpenTelemetry propagates W3C trace context through HTTP and RabbitMQ. JSON logs include timestamp, level, service, environment, version, traceId, spanId, requestId, eventId, actor pseudonymous ID, action, outcome, latency and safe error code. Micrometer exposes RED metrics (rate/errors/duration), JVM, DB pool, RabbitMQ lag, outbox age and scheduler delay. Health details are authenticated.

## Verification and delivery order

Tests: pure domain unit; controller/security slice; repository/migration integration; RabbitMQ/object-store integration with Testcontainers; contract tests; architecture tests (ArchUnit); end-to-end journeys; k6 and failure injection. Critical rules require boundary and concurrent cases.

Implementation sequence: shared conventions/sample service; identity/gateway/audit; equipment; maintenance; calibration/quality; stock; documents/notifications; reporting. Do not create a shared domain-model library. A small platform starter may standardize tracing, error format and security configuration, with independent versioning and no business entities.

