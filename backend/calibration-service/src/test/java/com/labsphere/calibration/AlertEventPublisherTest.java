package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.labsphere.calibration.adapter.out.messaging.AlertEventPublisher;
import java.nio.charset.StandardCharsets;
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
import tools.jackson.databind.ObjectMapper;

/** SCRUM-140: alert events leave the outbox only once the broker confirmed and routed them. */
@SpringBootTest(
    properties = {
      "labsphere.messaging.notifications-enabled=true",
      "labsphere.messaging.notification-initial-delay=1h"
    })
class AlertEventPublisherTest extends PostgresFixture {
  private static final String EXCHANGE = "labsphere.calibration.events";
  private static final String TYPE = "NonConformite.OUVERTE.v1";
  private final UUID alert = UUID.randomUUID();
  private final UUID other = UUID.randomUUID();
  @Autowired private JdbcTemplate jdbc;
  @Autowired private ObjectMapper json;
  @Autowired private AlertEventPublisher publisher;
  @MockitoBean private RabbitTemplate rabbit;
  @MockitoBean private JwtDecoder decoder;

  @AfterEach
  void removeOutboxFixtures() {
    jdbc.update("DELETE FROM calibration.outbox_events WHERE id IN (?,?)", alert, other);
  }

  private void outbox(UUID id, String type) {
    jdbc.update(
        """
        INSERT INTO calibration.outbox_events
          (id, aggregate_type, aggregate_id, event_type, payload, created_at)
        VALUES (?, 'NonConformity', 7, ?, '{"code":"E2E-1","pole":"CHIM"}'::jsonb, '-infinity')
        """,
        id,
        type);
  }

  private boolean published(UUID id) {
    return Boolean.TRUE.equals(
        jdbc.queryForObject(
            "SELECT published_at IS NOT NULL FROM calibration.outbox_events WHERE id=?",
            Boolean.class,
            id));
  }

  @Test
  void nackOrUnroutableKeepsTheEventPendingThenAConfirmedSendPublishesTheEnvelope() {
    outbox(alert, TYPE);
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
              confirm.setReturned(new ReturnedMessage(message, 312, "NO_ROUTE", EXCHANGE, TYPE));
              confirm.getFuture().complete(new CorrelationData.Confirm(true, null));
              return null;
            })
        .doAnswer(
            call -> {
              Message message = call.getArgument(2);
              var properties = message.getMessageProperties();
              assertThat(properties.getMessageId()).isEqualTo(alert.toString());
              assertThat(properties.getType()).isEqualTo(TYPE);
              assertThat(properties.getDeliveryMode()).isEqualTo(MessageDeliveryMode.PERSISTENT);
              var envelope = json.readTree(new String(message.getBody(), StandardCharsets.UTF_8));
              assertThat(envelope.get("eventId").asString()).isEqualTo(alert.toString());
              assertThat(envelope.get("schemaVersion").asInt()).isEqualTo(1);
              assertThat(envelope.get("producer").asString()).isEqualTo("calibration");
              assertThat(envelope.get("type").asString()).isEqualTo(TYPE);
              assertThat(envelope.get("payload").get("code").asString()).isEqualTo("E2E-1");
              CorrelationData confirm = call.getArgument(3);
              confirm.getFuture().complete(new CorrelationData.Confirm(true, null));
              return null;
            })
        .when(rabbit)
        .send(eq(EXCHANGE), eq(TYPE), any(Message.class), any(CorrelationData.class));

    for (int attempt = 0; attempt < 2; attempt++) {
      assertThatThrownBy(publisher::publishNext).isInstanceOf(AmqpException.class);
      assertThat(published(alert)).isFalse();
    }
    publisher.publishNext();
    assertThat(published(alert)).isTrue();
  }

  @Test
  void eventsThatAreNotAlertsAreLeftToTheirOwnPublisher() {
    // Other tests share this database and may leave real alert rows pending:
    // the broker confirms whatever is sent, only the foreign row matters here.
    doAnswer(
            call -> {
              CorrelationData confirm = call.getArgument(3);
              confirm.getFuture().complete(new CorrelationData.Confirm(true, null));
              return null;
            })
        .when(rabbit)
        .send(any(String.class), any(String.class), any(Message.class), any(CorrelationData.class));
    outbox(other, "Calibration.DECIDED.v1");
    publisher.publishNext();
    verify(rabbit, never())
        .send(
            eq(EXCHANGE),
            eq("Calibration.DECIDED.v1"),
            any(Message.class),
            any(CorrelationData.class));
    assertThat(published(other)).isFalse();
  }
}
