package com.labsphere.stock.adapter.in.messaging;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.labsphere.stock.application.MovementService;
import com.labsphere.stock.domain.StockException;
import com.rabbitmq.client.Channel;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/** Applies broker events through the transactional stock inbox. There is no HTTP entry point. */
@Component
@ConditionalOnProperty(name = "labsphere.messaging.piece-used-enabled", havingValue = "true")
public class PieceUsedListener {
  private static final Logger LOG = LoggerFactory.getLogger(PieceUsedListener.class);

  @JsonIgnoreProperties(ignoreUnknown = true)
  record Envelope(
      UUID id,
      int schemaVersion,
      String producer,
      String actor,
      long interventionId,
      long productId,
      String reference,
      BigDecimal quantity) {}

  private final MovementService movements;
  private final ObjectMapper json;

  @SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
  public PieceUsedListener(MovementService movements, ObjectMapper json) {
    this.movements = movements;
    this.json = json;
  }

  @RabbitListener(queues = "labsphere.stock.piece-used.v1")
  public void receive(Message message, Channel channel) throws IOException {
    long tag = message.getMessageProperties().getDeliveryTag();
    try {
      apply(message);
    } catch (AmqpRejectAndDontRequeueException error) {
      LOG.warn("Part-use message rejected: {}", error.getMessage());
      channel.basicReject(tag, false);
      return;
    } catch (RuntimeException error) {
      LOG.warn("Part-use message will retry: {}", error.getClass().getSimpleName());
      // RabbitMQ 4.3 counts basic.reject toward its delivery limit. basic.nack does not.
      channel.basicReject(tag, true);
      return;
    }
    channel.basicAck(tag, false);
  }

  private void apply(Message message) {
    try {
      var properties = message.getMessageProperties();
      if (message.getBody().length > 16384
          || !"PieceUsed.v1".equals(properties.getReceivedRoutingKey())) {
        throw new AmqpRejectAndDontRequeueException("Unexpected part-use delivery");
      }
      Envelope event = json.readValue(message.getBody(), Envelope.class);
      if (event == null
          || event.id() == null
          || event.schemaVersion() != 1
          || !"maintenance-service".equals(event.producer())
          || !event.id().toString().equals(properties.getMessageId())) {
        throw new AmqpRejectAndDontRequeueException("Invalid part-use envelope");
      }
      movements.applyPieceUsed(
          new MovementService.PieceUsed(
              event.id(),
              event.interventionId(),
              event.productId(),
              event.reference(),
              event.quantity(),
              event.actor()));
    } catch (JacksonException error) {
      throw new AmqpRejectAndDontRequeueException("Malformed part-use JSON");
    } catch (StockException error) {
      if (error.kind() == StockException.Kind.UNAVAILABLE) throw error;
      throw new AmqpRejectAndDontRequeueException("Part-use event refused: " + error.kind());
    }
  }
}
