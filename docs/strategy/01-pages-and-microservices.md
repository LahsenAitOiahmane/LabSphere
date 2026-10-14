# Product pages and microservices

## Page inventory

The application is role-aware. Navigation follows user work, not service names. Every list has loading, empty, filtered-empty, partial-error, forbidden and retry states. Validated evidence is amended by a linked correction, never edited in place.

| Area | Routes/pages | Core responsibilities |
|---|---|---|
| Session | `/login`, `/unauthorized`, `/session-expired` | Keycloak redirect, safe return, access guidance |
| Home | `/`, `/tasks`, `/alerts` | assigned work, deadlines, alerts and deep links |
| Dashboard | `/dashboard` | traffic lights, compliance, downtime, cost, stock risk, filters |
| Equipment | `/equipements`, `/equipements/nouveau`, `/equipements/:id` | register, identity, ownership, location and archive |
| Life record | `/equipements/:id/vie`, `/indicateurs`, `/documents` | immutable timeline, MTBF/MTTR, cost and versions |
| Imports/QR | `/equipements/import`, `/equipements/:id/qr` | dry run, row errors, report and revocable QR |
| Maintenance | `/maintenance`, `/maintenance/calendrier`, `/maintenance/plans` | workload, calendar, plans and deadlines |
| Interventions | `/interventions`, `/interventions/nouvelle`, `/interventions/:id` | failure, criticality, workflow, parts, cost and approval |
| Providers | `/prestataires`, `/prestataires/:id` | contacts, contracts, expiry and history |
| Calibration | `/etalonnages`, `/etalonnages/plans`, `/etalonnages/nouveau`, `/etalonnages/:id` | plans, measures, uncertainty, certificate and decision |
| Standards | `/etalons`, `/verifications` | validity and intermediate checks |
| Quality | `/qualite/non-conformites`, `/:id`, `/qualite/audits` | NC, impact, cause, CAPA, effectiveness and evidence |
| Stock | `/stocks`, `/stocks/produits`, `/stocks/produits/:id` | products, lots, thresholds, FDS and hazards |
| Operations | `/stocks/mouvements`, `/inventaires`, `/demandes-achat` | immutable ledger, variance and purchase workflow |
| Documents/reports | `/documents`, `/rapports` | integrity, retention and PDF/XLSX |
| Administration | `/admin/utilisateurs`, `/referentiels`, `/audit`, `/systeme` | identity, settings, audit chain and health |
| Preferences | `/notifications/preferences`, `/profil` | channels, digest, profile and locale |

Detail tabs remain deep-linkable. Irreversible transitions show impact and require confirmation. Tables support keyboard navigation, labeled columns, pagination, scoped export and persistent filters.

## Service catalog

### API gateway

Owns routing, JWT validation, CORS, body/rate limits and correlation IDs. It has no domain logic and never aggregates databases. It emits RFC 7807 errors and access telemetry.

### equipment-service

Owns poles, locations, suppliers, types, user references, equipment, life events and code sequences. Provides search/detail/archive/import/QR/life-record/KPI APIs. Consumes intervention, calibration, document and status facts to append life entries. Publishes versioned equipment facts.

### maintenance-service

Owns preventive plans, interventions, providers, status history and part declarations. Enforces `DECLAREE -> PRISE_EN_CHARGE -> EN_COURS -> RESOLUE -> VALIDEE`. A part declaration and `PieceUsed.v1` outbox row commit together. It stores a part snapshot; stock owns inventory.

### calibration-service

Owns standards, plans, runs/measures, intermediate checks, nonconformities, CAPA and the authoritative traffic-light engine. Calculations declare units, precision and rounding. Only Quality signs conformity. It publishes result, status and NC facts.

### stock-service

Owns products, chemical metadata, lots, balances, immutable movements, compatibility, inventories and purchases. Applies `PieceUsed.v1` idempotently in one transaction, uses FEFO where expiry applies, and prevents negative balances. Publishes threshold/expiry facts.

### document-service

Owns metadata/version records; MinIO/S3 owns bytes. Validates content MIME, extension and size, optionally malware-scans, hashes SHA-256, uses immutable keys, short-lived URLs and access logging. Publishes `DocumentVersionAdded.v1`.

### notification-service

Owns alerts, attempts, templates and preferences. Consumes facts, deduplicates by stable key, retries with backoff and sends poison messages to a DLQ. Acknowledgement does not alter the domain cause.

### Audit capability

Every service appends successful mutations to a restricted audit schema with actor, role, request/trace IDs, entity, before/after summary and hash-chain fields. Cross-service SQL reads are forbidden.

## Contract and consistency rules

- REST handles immediate validation/query; RabbitMQ distributes completed facts.
- Versioned OpenAPI and AsyncAPI contracts are compatibility-tested.
- Events carry ID, type, schema version, UTC time, producer, trace, actor and aggregate version.
- Delivery is at-least-once; consumers persist processed IDs and handlers are idempotent.
- Transactional outbox exposes age/failure metrics; each DLQ has an owner and replay runbook.
- No physical FK or direct query crosses service schemas. Optimistic conflicts return `409`.
- Dates use ISO 8601, instants UTC, UI timezone `Africa/Casablanca`.

If overhead threatens delivery, consolidate maintenance with calibration first, or document with notification, while preserving public contracts and schema boundaries.

