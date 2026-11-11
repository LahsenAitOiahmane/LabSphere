package com.labsphere.maintenance.adapter.out.messaging;

import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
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

/** Publishes one committed part-use event at a time. Unconfirmed rows remain in the outbox. */
@Component
@ConditionalOnProperty(name = "labsphere.messaging.piece-used-enabled", havingValue = "true")
public class PieceUsedPublisher {
  private record Pending(UUID id, String payload) {}

  private final JdbcTemplate jdbc;
  private final RabbitTemplate rabbit;

  @SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
  public PieceUsedPublisher(JdbcTemplate jdbc, RabbitTemplate rabbit) {
    this.jdbc = jdbc;
    this.rabbit = rabbit;
  }

  @Scheduled(
      fixedDelayString = "${labsphere.messaging.poll-delay:2s}",
      initialDelayString = "${labsphere.messaging.initial-delay:5s}")
  @Transactional
  public void publishNext() {
    var pending =
        jdbc.query(
            """
            SELECT id, payload::text FROM maintenance.outbox_events
            WHERE event_type='PieceUsed.v1' AND published_at IS NULL
            ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
            """,
            (rs, row) -> new Pending(rs.getObject("id", UUID.class), rs.getString("payload")));
    if (pending.isEmpty()) return;
    Pending event = pending.getFirst();
    var properties = new MessageProperties();
    properties.setMessageId(event.id().toString());
    properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
    properties.setDeliveryMode(MessageDeliveryMode.PERSISTENT);
    var confirm = new CorrelationData(event.id().toString());
    rabbit.send(
        "labsphere.maintenance.events",
        "PieceUsed.v1",
        new Message(event.payload().getBytes(StandardCharsets.UTF_8), properties),
        confirm);
    awaitRoutedConfirm(confirm);
    jdbc.update("UPDATE maintenance.outbox_events SET published_at=now() WHERE id=?", event.id());
  }

  private static void awaitRoutedConfirm(CorrelationData confirm) {
    try {
      if (!confirm.getFuture().get(5, TimeUnit.SECONDS).ack() || confirm.getReturned() != null) {
        throw new AmqpException("Part-use event was not confirmed and routed");
      }
    } catch (InterruptedException error) {
      Thread.currentThread().interrupt();
      throw new AmqpException("Part-use confirmation interrupted", error);
    } catch (ExecutionException | TimeoutException error) {
      throw new AmqpException("Part-use confirmation unavailable", error);
    }
  }
}
