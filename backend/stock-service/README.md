# stock-service

Products, lots and the immutable stock ledger (SCRUM-90), with concurrency-safe deductions,
intervention-linked consumption and low-stock / expiry alerts (SCRUM-91). Hexagonal layout,
same conventions as `equipment-service`.

## Rules

- **One path changes stock** (`MovementService`): the product row is locked
  (`SELECT … FOR UPDATE`), then its lots; ledger lines are inserted; the balance is written —
  in one transaction. Invariant: `stock_actuel = Σ lots.quantite_disponible = Σ ledger`.
- **Never negative**: refused with 422 by the domain and by DB `CHECK`s (product, lot, ledger).
  Proven by a test where 10 parallel consumptions race for 5 units: exactly 5 succeed.
- **FEFO**: consumption takes the lot that expires first; undated lots last; **expired lots are
  never consumed**.
- **Ledger** (`mouvements_stock`) is append-only (trigger). Signed quantity: `ENTREE` > 0,
  `SORTIE` < 0, `AJUSTEMENT` ± with a mandatory reason (managers only, lot stays in
  [0, quantity received]).
- **Idempotency**: receipts/consumptions/adjustments need `Idempotency-Key`; a replay returns
  the original result with `applied=false`, a reused key with another body is 409.
- **`PieceUsed.v1`** (from maintenance-service) is applied once per `eventId` (inbox table
  `evenements_traites`) by the internal use case `MovementService.applyPieceUsed`. It is **not**
  an HTTP endpoint and is not routed by the gateway, so no user token can submit a forged
  maintenance event; its only caller will be the RabbitMQ consumer on the internal network
  (tracked separately). Users record manual usage with `POST …/consumptions`. Insufficient stock
  is refused (a consumer should dead-letter the event rather than drive stock negative).
- **Alerts** (outbox): `StockSousSeuil.v1` only when the level gets worse
  (NORMAL → FAIBLE at/below minimum → CRITIQUE at zero); daily
  `LotPeremption.SOON|EXPIRED.v1` once per lot, date and kind (`STOCK_EXPIRY_CRON`).
- Chemicals carry hazard data; the CAS number checksum is verified. A product's type is
  immutable; it can be deactivated only at zero stock.

## Roles

| Action | Roles |
|---|---|
| Read products, lots, ledger | every platform role (stock is laboratory-wide) |
| Receive, consume (manual usage) | TECHNICIEN, RESPONSABLE_POLE, DIRECTEUR |
| Apply `PieceUsed.v1` | nobody over HTTP — internal event consumer only |
| Catalogue, adjustments, deactivation | RESPONSABLE_POLE, DIRECTEUR |

## Not yet included

Inventories (`inventaires`), purchase requests (`demandes_achat`) and part/equipment
compatibility from the data model are left for a later story.

## Configuration

| Variable | Default |
|---|---|
| `STOCK_DB_URL` | `jdbc:postgresql://localhost:15432/cac?currentSchema=stock` |
| `STOCK_DB_USER` / `STOCK_DB_PASSWORD` | `svc_stock` / configtree secret `stock_db_password` |
| `STOCK_EXPIRY_CRON` | `0 45 5 * * *` (Africa/Casablanca) |

The Azure delivery manifest does not yet mount this service's database secret: that
owner-reviewed change is needed before deployment.
