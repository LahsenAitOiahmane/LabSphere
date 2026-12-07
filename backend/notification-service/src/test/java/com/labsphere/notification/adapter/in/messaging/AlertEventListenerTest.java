package com.labsphere.notification.adapter.in.messaging;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import com.labsphere.notification.application.AlertIntake;
import com.labsphere.notification.domain.DomainEvent;
import com.labsphere.notification.domain.NotificationException;
import com.rabbitmq.client.Channel;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import tools.jackson.databind.json.JsonMapper;

/** SCRUM-140: what the consumer acknowledges, drops as poison or requeues. */
class AlertEventListenerTest {
  private static final long TAG = 42;
  private final AlertIntake intake = mock(AlertIntake.class);
  private final Channel channel = mock(Channel.class);
  private AlertEventListener listener;
  private UUID id;

  @BeforeEach
  void setUp() {
    listener = new AlertEventListener(intake, JsonMapper.builder().build());
    id = UUID.randomUUID();
  }

  private String envelope(String producer, int version, String type) {
    return """
        {"eventId":"%s","schemaVersion":%d,"producer":"%s","type":"%s",
         "payload":{"interventionId":8,"code":"INT-1","equipmentId":4,"pole":"CHIM",
                    "criticality":"CRITIQUE"},"unknownField":true}
        """
        .formatted(id, version, producer, type);
  }

  private Message message(String body, String exchange, String routingKey, String messageId) {
    MessageProperties properties = new MessageProperties();
    properties.setDeliveryTag(TAG);
    properties.setReceivedExchange(exchange);
    properties.setReceivedRoutingKey(routingKey);
    properties.setMessageId(messageId);
    return new Message(body.getBytes(StandardCharsets.UTF_8), properties);
  }

  private Message valid() {
    return message(
        envelope("maintenance", 1, "Intervention.DECLAREE.v1"),
        "labsphere.maintenance.events",
        "Intervention.DECLAREE.v1",
        id.toString());
  }

  @Test
  void aValidEventReachesTheInboxAndIsAcknowledgedAfterwards() throws Exception {
    listener.receive(valid(), channel);
    ArgumentCaptor<DomainEvent> event = ArgumentCaptor.forClass(DomainEvent.class);
    verify(intake).receive(event.capture());
    org.assertj.core.api.Assertions.assertThat(event.getValue().eventId()).isEqualTo(id);
    org.assertj.core.api.Assertions.assertThat(event.getValue().type())
        .isEqualTo("Intervention.DECLAREE.v1");
    org.assertj.core.api.Assertions.assertThat(event.getValue().payload())
        .containsEntry("code", "INT-1");
    verify(channel).basicAck(TAG, false);
    verify(channel, never()).basicReject(any(Long.class), any(Boolean.class));
  }

  @Test
  void poisonedOrForgedMessagesAreDroppedWithoutRequeue() throws Exception {
    String good = envelope("maintenance", 1, "Intervention.DECLAREE.v1");
    Message[] poison = {
      message("{not json", "labsphere.maintenance.events", "x", id.toString()),
      message("x".repeat(65537), "labsphere.maintenance.events", "x", id.toString()),
      message("null", "labsphere.maintenance.events", "x", id.toString()),
      // unknown producer, wrong schema version
      message(
          envelope("document", 1, "Intervention.DECLAREE.v1"),
          "labsphere.document.events",
          "Intervention.DECLAREE.v1",
          id.toString()),
      message(
          envelope("maintenance", 2, "Intervention.DECLAREE.v1"),
          "labsphere.maintenance.events",
          "Intervention.DECLAREE.v1",
          id.toString()),
      // producer claims maintenance but arrived from the stock exchange
      message(good, "labsphere.stock.events", "Intervention.DECLAREE.v1", id.toString()),
      // routing key and message id must match the envelope
      message(good, "labsphere.maintenance.events", "Other.v1", id.toString()),
      message(good, "labsphere.maintenance.events", "Intervention.DECLAREE.v1", "another-message"),
    };
    for (Message each : poison) {
      Channel fresh = mock(Channel.class);
      listener.receive(each, fresh);
      verify(fresh).basicReject(TAG, false);
      verify(fresh, never()).basicAck(any(Long.class), any(Boolean.class));
    }
    verify(intake, never()).receive(any());
  }

  @Test
  void anInvalidPayloadIsDroppedButAnUnavailableInboxIsRetried() throws Exception {
    doThrow(NotificationException.invalid("bad payload")).when(intake).receive(any());
    listener.receive(valid(), channel);
    verify(channel).basicReject(TAG, false);

    Channel retry = mock(Channel.class);
    doThrow(new IllegalStateException("database down")).when(intake).receive(any());
    listener.receive(valid(), retry);
    verify(retry).basicReject(TAG, true);
    verify(retry, never()).basicAck(any(Long.class), any(Boolean.class));
  }
}
