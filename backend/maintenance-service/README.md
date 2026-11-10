# maintenance-service

Preventive maintenance plans (SCRUM-82) and the corrective/preventive intervention
workflow (SCRUM-83). Hexagonal layout, same conventions as `equipment-service`.

## Workflow

```
DECLAREE -> PRISE_EN_CHARGE -> EN_COURS -> RESOLUE -> VALIDEE
DECLAREE -> ANNULEE            RESOLUE -> EN_COURS (validation refused, comment required)
```

| Action | Who |
|---|---|
| Declare (`POST /api/v1/interventions`, `Idempotency-Key`) | any role with access to the equipment's pole |
| Assign / validate / refuse | `RESPONSABLE_POLE` of the pole or `DIRECTEUR` |
| Start / resolve | the assigned technician, or a manager of the pole |
| Validate | never the assigned technician nor whoever resolved it (`resolvedBy`); enforced in the domain and by a database constraint (V2) |
| Cancel (DECLAREE only) | the declarant or a manager |
| Plans: create / update / deactivate | `RESPONSABLE_POLE` of the pole or `DIRECTEUR` |

Every mutation of an existing record needs `If-Match: "<version>"` (stale → 409,
illegal transition → 422). Out-of-scope records answer 404. Costs are hidden from
`UTILISATEUR`. Contract: `src/main/resources/openapi/maintenance-api.yaml`.

## Data and events

- Schema `maintenance` (Flyway `V1__maintenance_workflow.sql`), owned by `svc_maintenance`.
  Equipment and stock ids are logical references; equipment pole/type/code are
  snapshots verified through the equipment API (`EQUIPMENT_SERVICE_URL`, caller's
  token forwarded). No query ever touches another schema.
- Status history, declared parts and audit entries are append-only (DB triggers).
- Outbox events (same transaction as the change): `Intervention.<STATUS>.v1`,
  `PieceUsed.v1` (one per declared part, for stock-service),
  `MaintenancePlan.CREATED|UPDATED|DEACTIVATED.v1`, `MaintenancePlan.DUE_SOON|OVERDUE.v1`.
  As in equipment-service, no RabbitMQ publisher exists yet (technical plan, priority 4).
- Validating a PREVENTIVE intervention restarts its plan cycle from that day.
- A daily job (`MAINTENANCE_DEADLINE_CRON`, Africa/Casablanca) records J-30 and overdue
  deadlines once per plan/due date/kind; reruns are harmless.

## Configuration

| Variable | Default |
|---|---|
| `MAINTENANCE_DB_URL` | `jdbc:postgresql://localhost:15432/cac?currentSchema=maintenance` |
| `MAINTENANCE_DB_USER` / `MAINTENANCE_DB_PASSWORD` | `svc_maintenance` / configtree secret `maintenance_db_password` |
| `EQUIPMENT_SERVICE_URL` | `http://localhost:8082` (fixed internal upstream) |
| `MAINTENANCE_DEADLINE_CRON` | `0 15 6 * * *` |

The Azure delivery manifest (`infra/delivery/delivery.py`) does not yet mount this
service's database secret: that owner-reviewed change is needed before deployment.
