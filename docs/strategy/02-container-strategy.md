# Container strategy

## Image contract

Images are reproducible, minimal, non-root, observable and multi-architecture (`amd64`, `arm64`). The same digest moves from CI to staging and production.

- Spring: Maven/Temurin JDK 21 build stage; pinned JRE runtime; layered JAR; UID 10001; read-only root and temporary writable volume only.
- Frontend: Node LTS builder with `npm ci`; unprivileged static server. Runtime settings come from `config.json`, not a rebuilt bundle.
- Labels include source, revision, created time, version and license. Deploy by `@sha256`; tags are pointers.
- Attach Syft SBOM, Trivy scan and Cosign keyless signature/provenance.
- Startup, liveness and readiness have distinct semantics; readiness avoids cascading deep checks.

## Compose topology and configuration

Use `compose.yaml` with `compose.dev.yaml`, `compose.staging.yaml`, and `compose.observability.yaml`. Networks: `edge` (proxy/gateway/frontend), `app`, internal `data`, and internal `observability`. Only 80/443 are public. Admin consoles require VPN/bastion/identity proxy.

Commit `.env.example`, never values. Local secrets are ignored; CI uses GitHub Environments/OIDC; runtime uses vault/encrypted secrets. Each service DB identity accesses only its schema and audit insert. Validate typed configuration at startup.

## Stateful components

- PostgreSQL: explicit major version, durable volume, Flyway pre-deploy, pool, WAL-aware backup and clean restore test.
- RabbitMQ: durable exchanges/queues, publisher confirms, DLQ and queue-depth alerts; quorum queues only with enough nodes.
- MinIO: local/staging; consider provider object storage for production after portability review.
- Redis: disposable cache/rate-limit counters only.
- Elastic/OpenSearch: isolate from transactions with memory, disk and retention limits.

| Container | CPU request | Memory request | Initial limit |
|---|---:|---:|---:|
| Java service/gateway | 100m | 256 MiB | 512 MiB |
| frontend/proxy | 25m | 32 MiB | 128 MiB |
| Keycloak | 250m | 512 MiB | 1 GiB |
| PostgreSQL | 250m | 1 GiB | 2 GiB |
| RabbitMQ | 100m | 256 MiB | 768 MiB |
| Redis | 25m | 64 MiB | 256 MiB |

These are hypotheses changed from staging evidence. Elastic needs separate sizing.

## Gates and operations

Hadolint passes; no unaccepted exploitable Critical/High final-layer CVE. Structure tests verify user, labels, entry point, files and health. Smoke tests run with read-only root and dropped capabilities. Buildx produces both architectures and an ARM smoke test blocks OCI release. JSON logs go to stdout/stderr. Graceful shutdown drains within 30 seconds. Quarterly restore rehearsals recover business data/configuration, never layers, and record RPO/RTO evidence.

