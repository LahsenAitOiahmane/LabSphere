# Maintenance to stock delivery

SCRUM-91 connects the existing maintenance outbox to the stock inbox. Maintenance
publishes only `PieceUsed.v1`. The publisher locks one pending row, sends a
persistent message, and marks it published only after a broker confirmation and
no routing return. A crash after confirmation can publish the event again. Stock
uses the existing event-ID lock and inbox to apply it once, in the same
transaction as the movement and any low-stock outbox record.

The stock listener acknowledges after the transaction succeeds. Invalid events
and terminal domain refusals go to the dead-letter queue. The quorum queue limits
transient redeliveries. Its policy uses at-least-once dead-lettering and rejects
new publications if the queue reaches its limit. Inspect and reconcile dead-letter
messages before replay. Do not manually deduct stock while a corresponding event
is pending. Low-stock alerts are recorded in the outbox. Delivering them to a user
requires the notification service.

## Broker and credentials

`provision_piece_used.py` uses the existing loopback management listener. It
creates the two exchanges, two durable queues, bindings and policy in `labsphere`.
It provisions dedicated RabbitMQ accounts with permission to write only the
maintenance exchange or read only the stock queue. Application containers receive
only their own credential, separate from the database secret. The existing broker
admin secret stays on the operator side. Neither the gateway nor any public HTTP
route accepts broker events.

The parent POM selects RabbitMQ Java client 5.34.0. The dependency and packaged
runtime scans flagged four High findings in Spring Boot's default 5.30.0. Remove
the override when Spring Boot manages a version that passes both checks.
[RabbitMQ Java client release](https://github.com/rabbitmq/rabbitmq-java-client/releases/tag/v5.34.0).

For local development, bring up the reviewed local dependencies from the repository
root, then run:

```powershell
py -3 infra/local/dev.py up
py -3 infra/compose/rabbitmq/provision_piece_used.py
$env:PIECE_USED_DELIVERY_ENABLED = 'true'
```

Start the two Java applications with the usual local configtree directories. Use
`RABBITMQ_HOST` and `RABBITMQ_PORT` for a custom local AMQP address. The CI test
starts both JARs against its own disposable PostgreSQL and RabbitMQ project and
checks confirmation, duplicate delivery, low-stock record, and dead-lettering.

## Azure rollout and recovery

The flow defaults to disabled. Before the first deployment of this change, verify a
recent backup, stop the delivery timer for the operator window, and wait for any
active rollout to finish. From accepted source, run:

```sh
sudo python3 -B infra/compose/rabbitmq/provision_piece_used.py --azure
```

The operator sets the enable marker only after provisioning succeeds. Review pending
maintenance events before enabling. Existing outbox rows will publish too, so
reconcile any matching manual deductions first. Install the accepted delivery
controller, then resume delivery using the normal CI and image gates.

Verify the two application accounts connect, the consumer is present, a controlled
test event clears the outbox and produces one stock movement, and the dead-letter
queue is monitored. On rollback keep both queues and all outbox and inbox records.
Pause publishing/consumption through the reviewed delivery configuration before
investigating rejected events. An image rollback does not undo completed movements.

See [publisher confirms](https://docs.spring.io/spring-amqp/reference/amqp/template.html),
[quorum queue behavior](https://www.rabbitmq.com/docs/quorum-queues), and the
[RabbitMQ management API](https://www.rabbitmq.com/docs/http-api-reference).
