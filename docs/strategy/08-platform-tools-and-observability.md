# Platform tools, observability and ELK strategy

## Toolchain by responsibility

| Capability | Primary | Alternative/notes |
|---|---|---|
| Logs/SIEM | Elastic Stack + Elastic Security | OpenSearch or Loki if licensing/resources dominate |
| Metrics | Prometheus, Alertmanager, Grafana | provider-managed metrics later |
| Traces | OpenTelemetry Collector + Tempo/Elastic APM | sampling controlled by environment |
| Uptime | Blackbox Exporter or Uptime Kuma | synthetic login/read-only equipment lookup |
| Identity | Keycloak | managed IdP only after cost/feature review |
| Secrets | provider vault + External Secrets | SOPS/age for bootstrap GitOps secrets |
| Artifacts | GHCR, Maven/npm registry | retention and immutability policies |
| API/docs | springdoc OpenAPI, AsyncAPI, Swagger UI | Spectral lint and breaking-change check |
| Project | Jira + GitHub integration | Jira key in branch/commit/PR |
| IaC | Terraform, Helm, Ansible/cloud-init | tflint, Checkov, kube-linter |
| Security | CodeQL, Semgrep, Gitleaks, Dependency-Check, Trivy, ZAP | Wazuh only if host detection is justified |
| Testing | JUnit/Mockito/Testcontainers, Vitest/RTL, Playwright, k6 | Pact/Cloud Contract for high-risk contracts |
| Operations | runbooks, ADRs, incident templates | Backstage is unnecessary at current scale |

## Telemetry architecture

Applications and infrastructure emit JSON logs, Prometheus metrics and OpenTelemetry traces. A collector/Elastic Agent enriches environment/service/version and forwards to Elasticsearch; Logstash is used only for transformations that ingest pipelines or the collector cannot perform. Kibana handles investigation/security; Grafana provides service SLO and capacity views. Alertmanager/Elastic rules route by severity and ownership.

Required log fields: timestamp UTC, level, service, environment, version, host/pod, traceId, spanId, requestId, eventId, route template, status, duration, outcome, safe error code and pseudonymous actor. Never log passwords, tokens, cookies, document bodies, measurement attachments or unnecessary personal data.

## Indexing, retention and cost

Use data streams: `logs-app-*`, `logs-access-*`, `logs-security-*`, `logs-audit-*`, `metrics-*`. Normalize to ECS. Route malformed events to a dead-letter data stream and alert on parse failure.

Proposed retention, subject to legal/UCA validation:

- application/access debug: 7 days hot, 30 days total;
- security: 30 days searchable, 12 months archived;
- business audit: five years, encrypted and integrity-protected;
- metrics: 15-second raw for 15 days, downsampled 5-minute for 13 months;
- traces: 7 days with head sampling, 100% sampling for errors/high latency.

Set disk watermarks, shard caps and daily ingestion budgets. Redact before storage, not only in Kibana. Access uses least privilege and all Kibana/admin actions are audited.

## Dashboards and alerts

Dashboards:

1. Service overview: rate, errors, p50/p95/p99, saturation and deployments.
2. JVM/data: heap/GC, threads, DB pool/query latency, RabbitMQ depth/age, outbox lag.
3. Business operations: due calibration/maintenance, red equipment, stock risk, notification failures.
4. Identity/security: login failures/success after failures, role changes, 401/403 bursts and unusual admin access.
5. Audit integrity: writes by action/service, chain verification, export and anomalous volume.
6. Infrastructure: CPU/memory/disk, OOM/restarts, certificates, backups and collectors.

Alert severities: P1 data loss/security breach/system unavailable (immediate); P2 critical journey/SLO burn or queue growing (15 minutes); P3 degraded capacity/job failure (business hours); P4 informational/ticket. Every alert has owner, impact, validation query, runbook, silence rule and test.

Implement the 12 source SIEM cases: brute force; success after failures; unusual geography/time; privilege change; 401/403 burst; SQL/XSS pattern; repeated rejected upload; mass evidence changes; root/SSH failures; unexpected restart; missing log volume; admin access from disallowed source. Tune against baseline and test with safe simulations. Detection is not complete until it routes and the runbook works.

## Backup, incident and operational practice

Back up PostgreSQL and objects daily, encrypt, copy to a separate failure domain and keep daily 30 days/monthly 12 months unless policy changes. Monitor freshness and size. Quarterly restore to a clean environment and verify row/object counts, hashes, login and a critical journey.

Incident flow: detect, assign commander, contain, preserve evidence, eradicate, recover, communicate, and hold blameless review with actions. Security incidents restrict evidence access and follow UCA/CNDP notification decisions. Track MTTD, MTTA, MTTR, false-positive rate, SLO burn, backup age, restore duration and telemetry cost.

## Rollout plan

- Sprint 0–1: structured logs, correlation IDs, Actuator/Micrometer, Prometheus/Grafana, uptime and backup freshness.
- Sprint 2–4: OpenTelemetry traces, RabbitMQ/outbox dashboards and business alerts.
- Sprint 5–6: Elastic ingestion, ILM, Kibana dashboards and five highest-priority detections.
- Sprint 7: all required detections tested, restore exercise, on-call/game day and evidence pack.
- After production: tune retention/sampling monthly; add Wazuh only after host-threat requirements and resource cost are proven.

