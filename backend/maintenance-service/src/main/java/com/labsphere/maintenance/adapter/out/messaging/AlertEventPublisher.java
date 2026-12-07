package com.labsphere.maintenance.adapter.out.messaging;

import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/** At-least-once transport of committed alert events; notification's inbox removes duplicates. */
@Component
@ConditionalOnProperty(name = "labsphere.messaging.notifications-enabled", havingValue = "true")
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class AlertEventPublisher {
  private record Pending(UUID id, String type, String payload) {}

  private final JdbcTemplate jdbc;
  private final RabbitTemplate rabbit;
  private final ObjectMapper json;

  public AlertEventPublisher(JdbcTemplate jdbc, RabbitTemplate rabbit, ObjectMapper json) {
    this.jdbc = jdbc;
    this.rabbit = rabbit;
    this.json = json;
  }

  @Scheduled(
      fixedDelayString = "${labsphere.messaging.notification-poll-delay:2s}",
      initialDelayString = "${labsphere.messaging.notification-initial-delay:10s}")
  @Transactional
  public void publishNext() {
    var rows =
        jdbc.query(
            """
      SELECT id,event_type,payload::text FROM maintenance.outbox_events
      WHERE published_at IS NULL AND event_type IN ('MaintenancePlan.DUE_SOON.v1','MaintenancePlan.OVERDUE.v1','Intervention.DECLAREE.v1')
      ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
      """,
            (rs, n) ->
                new Pending(
                    rs.getObject("id", UUID.class),
                    rs.getString("event_type"),
                    rs.getString("payload")));
    if (rows.isEmpty()) return;
    Pending pending = rows.getFirst();
    var properties = new MessageProperties();
    properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
    properties.setMessageId(pending.id().toString());
    properties.setType(pending.type());
    properties.setDeliveryMode(MessageDeliveryMode.PERSISTENT);
    var data =
        json.writeValueAsBytes(
            Map.of(
                "eventId",
                pending.id(),
                "schemaVersion",
                1,
                "producer",
                "maintenance",
                "type",
                pending.type(),
                "payload",
                json.readTree(pending.payload())));
    var confirm = new CorrelationData(pending.id().toString());
    rabbit.send(
        "labsphere.maintenance.events", pending.type(), new Message(data, properties), confirm);
    try {
      if (!confirm.getFuture().get(Duration.ofSeconds(5).toMillis(), TimeUnit.MILLISECONDS).ack()
          || confirm.getReturned() != null)
        throw new AmqpException("Alert event was not confirmed and routed");
    } catch (InterruptedException error) {
      Thread.currentThread().interrupt();
      throw new AmqpException("Alert publication interrupted", error);
    } catch (java.util.concurrent.ExecutionException
        | java.util.concurrent.TimeoutException error) {
      throw new AmqpException("Alert publication unavailable", error);
    }
    jdbc.update("UPDATE maintenance.outbox_events SET published_at=now() WHERE id=?", pending.id());
  }
}
