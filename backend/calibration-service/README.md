# calibration-service

Calibration plans and records (SCRUM-85), Quality's signed conformity decision and the
non-conformity / CAPA workflow (SCRUM-86), and the authoritative equipment traffic light
(SCRUM-87). Hexagonal layout, same conventions as `equipment-service`.

## Calibration (M4)

```
BROUILLON -> SAISI (measures, re-enterable) -> EN_VALIDATION (certificate) -> VALIDE | NON_CONFORME
```

- Code `CAL-AAAA-TYPE-NNN`. A plan supplies the type and default standard; the standard
  must be active and valid on the calibration date (traceability), the date not in the future.
- Deviation = |measured − reference|, `BigDecimal` scale 6, `HALF_UP`, also computed by the
  database (`ecart`, `conforme` generated columns). A point conforms when deviation ≤ tolerance
  (simple acceptance rule of the data model; uncertainty is reported, not used as a guard band,
  until Quality approves another decision rule).
- **Only `QUALITE` decides, never the operator** (enforced by domain and a DB check).
  `CONFORME` is refused (422) if any point is out of tolerance.
- The decision is sealed by a SHA-256 hash of the canonical content (code, equipment, date,
  operator, standard, certificate, uncertainty, decision, signer, instant, next date, every
  measure). `GET /api/v1/calibrations/{id}/signature` recomputes it to detect tampering.
- Measures are frozen by a DB trigger once submitted.
- `VALIDE` reschedules the plan (`date + periodicity`); `NON_CONFORME` opens a `MAJEURE`
  non-conformity automatically.

## Non-conformities (M6)

```
OUVERTE -> EN_ANALYSE (cause + impact) -> ACTIONS_EN_COURS (≥1 action)
        -> VERIFICATION (all actions done) -> CLOTUREE | back to ACTIONS_EN_COURS (ineffective)
```

Opened by Quality, the director or the pole manager; every later step is Quality's. An action
is completed by its responsible person or by Quality. Code `NC-AAAA-NNN`.

## Traffic light (unified rule, data model §5.5)

| Light | Reasons |
|---|---|
| ROUGE | calibration expired, last decided calibration NON_CONFORME, open MAJEURE/CRITIQUE NC |
| ORANGE | calibration due within 30 days, open MINEURE NC |
| VERT | none of the above |

Recomputed after every decision, NC transition and plan change, and by the daily job
(`CALIBRATION_DEADLINE_CRON`). Stored in `statuts_equipements` (never entered by hand);
a change emits `StatutEquipementChange.v1`. Maintenance/stock facts (breakdown in progress,
critical stock) join the rule once their RabbitMQ events are consumed.

## Events (outbox, same transaction)

`EtalonnageValide.v1`, `EtalonnageNonConforme.v1`, `Calibration.<STATUS>.v1`,
`NonConformite.<STATUS>.v1`, `CalibrationPlan.CREATED|UPDATED|DEACTIVATED|DUE_SOON|EXPIRED.v1`,
`StatutEquipementChange.v1`. No RabbitMQ publisher exists yet (technical plan, priority 4).

## Configuration

| Variable | Default |
|---|---|
| `CALIBRATION_DB_URL` | `jdbc:postgresql://localhost:15432/cac?currentSchema=calibration` |
| `CALIBRATION_DB_USER` / `CALIBRATION_DB_PASSWORD` | `svc_calibration` / configtree secret `calibration_db_password` |
| `EQUIPMENT_SERVICE_URL` | `http://localhost:8082` (fixed internal upstream) |
| `CALIBRATION_DEADLINE_CRON` | `0 30 5 * * *` (Africa/Casablanca) |

The Azure delivery manifest does not yet mount this service's database secret: that
owner-reviewed change is needed before deployment.
