# notification-service

Alerts and their delivery (SCRUM-94): in-app alerts for everyone in scope, and opt-in e-mail
with retries.

## Where alerts come from

Other services write domain events to their outbox. The internal use case
`AlertIntake.receive(event)` turns them into alerts **exactly once per event id** (inbox table
`evenements_recus`). It is not an HTTP endpoint and is not routed by the gateway, so no user
token can forge an alert.

The caller is `AlertEventListener`, the RabbitMQ consumer enabled by
`NOTIFICATION_DELIVERY_ENABLED=true`. `infra/compose/rabbitmq/provision_alerts.py` declares the
durable quorum queue `labsphere.notification.alerts.v1`, bound to
`labsphere.{maintenance,calibration,stock}.events` and to the dead-letter exchange
`labsphere.notification.dead`. The listener checks the envelope producer, exchange, routing key
and message id, acknowledges only after the inbox transaction commits, rejects malformed or
oversized events without requeue (dead-lettered after 5 deliveries), and requeues transient
failures.

| Event | Alert | Level | Scope |
|---|---|---|---|
| `MaintenancePlan.DUE_SOON.v1` / `OVERDUE.v1` | `MAINTENANCE_J30` / `MAINTENANCE_DEPASSEE` | ORANGE / ROUGE | pole |
| `CalibrationPlan.DUE_SOON.v1` / `EXPIRED.v1` | `ETALONNAGE_J30` / `ETALONNAGE_EXPIRE` | ORANGE / ROUGE | pole |
| `Intervention.DECLAREE.v1` (criticality ELEVEE / CRITIQUE) | `PANNE` | ORANGE / ROUGE | pole |
| `NonConformite.OUVERTE.v1` (MINEURE / MAJEURE, CRITIQUE) | `NON_CONFORMITE` | ORANGE / ROUGE | pole |
| `StockSousSeuil.v1` (FAIBLE / CRITIQUE) | `STOCK_FAIBLE` / `STOCK_CRITIQUE` | ORANGE / ROUGE | laboratory |
| `LotPeremption.SOON.v1` / `EXPIRED.v1` | `PEREMPTION_PROCHE` / `PEREMPTION_DEPASSEE` | ORANGE / ROUGE | laboratory |

Any other event is recorded as ignored. A deduplication key (plan + due date, intervention,
non-conformity, lot + expiry date, stock event id) makes a replay or a second producer event
harmless. Malformed events (bad pole, missing ids) are refused.

## Rules

- **Visibility**: pole alerts for members of the pole, QUALITE and DIRECTEUR; laboratory-wide
  alerts for every platform role; otherwise 404.
- **Acknowledgement** (`If-Match`): RESPONSABLE_POLE of the pole (any manager for laboratory
  alerts), QUALITE, DIRECTEUR. Audited.
- **E-mail opt-in**: TECHNICIEN, RESPONSABLE_POLE, QUALITE, DIRECTEUR only. The address is the
  caller's **verified** Keycloak e-mail (`email`, `email_verified`), never a value from the
  request. The caller's poles are recorded with the subscription and choose which alerts they
  receive.
- **Delivery**: one row per alert and recipient (unique), so a redelivered event never sends
  twice. A job claims due rows with `FOR UPDATE SKIP LOCKED` (no double send across
  instances), sends plain text, and on failure retries after 1, 2, 4 and 8 minutes before
  marking the delivery failed. Only a short error code is stored (`SMTP_AUTH`, `SMTP_SEND`...),
  never the server's message. Delivery is at-least-once.
- **E-mail is off by default** (`NOTIFICATION_MAIL_ENABLED=false`): no delivery is queued and no
  mail server is contacted. Enabling it requires `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`,
  `SPRING_MAIL_USERNAME`, the `notification_smtp_password` secret file and
  `NOTIFICATION_MAIL_FROM`; STARTTLS is required. Use a test mail server before real recipients.

## API

See `src/main/resources/openapi/notification-api.yaml`.
