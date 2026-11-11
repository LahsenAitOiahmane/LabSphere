package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;

import com.labsphere.maintenance.adapter.out.messaging.PieceUsedPublisher;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(
    properties = {
      "labsphere.messaging.piece-used-enabled=true",
      "labsphere.messaging.initial-delay=1h"
    })
class PieceUsedPublisherTest extends PostgresFixture {
  private final UUID eventId = UUID.randomUUID();
  @Autowired private JdbcTemplate jdbc;
  @Autowired private PieceUsedPublisher publisher;
  @MockitoBean private RabbitTemplate rabbit;
  @MockitoBean private JwtDecoder decoder;

  @AfterEach
  void removeOutboxFixture() {
    jdbc.update("DELETE FROM maintenance.outbox_events WHERE id=?", eventId);
  }

  @Test
  void leavesUnconfirmedAndUnroutableRowsPendingUntilConfirmed() {
    jdbc.update(
        """
        INSERT INTO maintenance.outbox_events
          (id, aggregate_type, aggregate_id, event_type, payload, created_at)
        VALUES (?, 'Intervention', 1, 'PieceUsed.v1', '{}'::jsonb, '-infinity')
        """,
        eventId);
    String exchange = "labsphere.maintenance.events";
    String routingKey = "PieceUsed.v1";
    doAnswer(
            call -> {
              CorrelationData confirm = call.getArgument(3);
              confirm.getFuture().complete(new CorrelationData.Confirm(false, "fixture"));
              return null;
            })
        .doAnswer(
            call -> {
              Message message = call.getArgument(2);
              CorrelationData confirm = call.getArgument(3);
              confirm.setReturned(
                  new ReturnedMessage(message, 312, "NO_ROUTE", exchange, routingKey));
              confirm.getFuture().complete(new CorrelationData.Confirm(true, null));
              return null;
            })
        .doAnswer(
            call -> {
              Message message = call.getArgument(2);
              assertThat(message.getMessageProperties().getMessageId())
                  .isEqualTo(eventId.toString());
              assertThat(message.getMessageProperties().getDeliveryMode())
                  .isEqualTo(MessageDeliveryMode.PERSISTENT);
              CorrelationData confirm = call.getArgument(3);
              confirm.getFuture().complete(new CorrelationData.Confirm(true, null));
              return null;
            })
        .when(rabbit)
        .send(eq(exchange), eq(routingKey), any(Message.class), any(CorrelationData.class));

    for (int i = 0; i < 2; i++) {
      assertThatThrownBy(publisher::publishNext).isInstanceOf(AmqpException.class);
      assertThat(isPublished()).isFalse();
    }
    publisher.publishNext();
    assertThat(isPublished()).isTrue();
  }

  private boolean isPublished() {
    return Boolean.TRUE.equals(
        jdbc.queryForObject(
            "SELECT published_at IS NOT NULL FROM maintenance.outbox_events WHERE id=?",
            Boolean.class,
            eventId));
  }
}
