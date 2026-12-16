package com.labsphere.notification.adapter.in.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.labsphere.notification.application.AlertIntake;
import com.labsphere.notification.domain.DomainEvent;
import com.labsphere.notification.domain.NotificationException;
import com.rabbitmq.client.Channel;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/** No HTTP event ingress. Acknowledge only after the transactional inbox commits. */
@Component
@ConditionalOnProperty(name = "labsphere.messaging.notifications-enabled", havingValue = "true")
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class AlertEventListener {
  @JsonIgnoreProperties(ignoreUnknown = true)
  record Envelope(
      UUID eventId, int schemaVersion, String producer, String type, Map<String, Object> payload) {}

  private final AlertIntake intake;
  private final ObjectMapper json;

  public AlertEventListener(AlertIntake intake, ObjectMapper json) {
    this.intake = intake;
    this.json = json;
  }

  @RabbitListener(queues = "labsphere.notification.alerts.v1")
  public void receive(Message message, Channel channel) throws IOException {
    long tag = message.getMessageProperties().getDeliveryTag();
    try {
      if (message.getBody().length > 65536) throw NotificationException.invalid("Event too large");
      Envelope event = json.readValue(message.getBody(), Envelope.class);
      String exchange = message.getMessageProperties().getReceivedExchange();
      if (event == null
          || event.eventId() == null
          || event.schemaVersion() != 1
          || !Set.of("maintenance", "calibration", "stock").contains(event.producer())
          || !("labsphere." + event.producer() + ".events").equals(exchange)
          || !java.util.Objects.equals(
              event.type(), message.getMessageProperties().getReceivedRoutingKey())
          || !event.eventId().toString().equals(message.getMessageProperties().getMessageId()))
        throw NotificationException.invalid("Invalid event envelope");
      intake.receive(new DomainEvent(event.eventId(), event.type(), event.payload()));
    } catch (JacksonException | NotificationException | IllegalArgumentException error) {
      channel.basicReject(tag, false);
      return;
    } catch (RuntimeException unavailable) {
      channel.basicReject(tag, true);
      return;
    }
    channel.basicAck(tag, false);
  }
}
