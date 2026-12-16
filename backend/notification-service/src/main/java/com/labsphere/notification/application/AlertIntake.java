package com.labsphere.notification.application;

import com.labsphere.notification.domain.AlertRules;
import com.labsphere.notification.domain.DomainEvent;
import com.labsphere.notification.domain.NewAlert;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Turns domain events into alerts, exactly once per event id (inbox). Internal use case only: it
 * trusts the event, so it is never exposed through the public API or the gateway. Its caller is
 * {@link com.labsphere.notification.adapter.in.messaging.AlertEventListener}, the RabbitMQ consumer
 * on the internal broker.
 */
@Service
public class AlertIntake {
  static final String SYSTEM = "system:notification";
  private final AlertStore store;
  private final boolean mailEnabled;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public AlertIntake(
      AlertStore store,
      @Value("${labsphere.notification.mail.enabled:false}") boolean mailEnabled) {
    this.store = store;
    this.mailEnabled = mailEnabled;
  }

  @Transactional
  public AlertStore.Processed receive(DomainEvent event) {
    store.lockKey("notification-event:" + event.eventId());
    Optional<AlertStore.Processed> already = store.processed(event.eventId());
    if (already.isPresent()) return already.get();
    Optional<NewAlert> candidate = AlertRules.alertFor(event);
    if (candidate.isEmpty()) {
      store.recordEvent(event.eventId(), event.type(), AlertStore.Outcome.IGNORE, null);
      return new AlertStore.Processed(AlertStore.Outcome.IGNORE, null);
    }
    NewAlert alert = candidate.get();
    Optional<Long> created = store.insertAlert(alert);
    if (created.isEmpty()) {
      Long existing = store.alertIdByKey(alert.deduplicationKey()).orElse(null);
      store.recordEvent(event.eventId(), event.type(), AlertStore.Outcome.DOUBLON, existing);
      return new AlertStore.Processed(AlertStore.Outcome.DOUBLON, existing);
    }
    long id = created.get();
    if (mailEnabled) store.queueDeliveries(id, alert.pole());
    store.audit("Alert", id, "CREATE", null, alert, SYSTEM);
    store.recordEvent(event.eventId(), event.type(), AlertStore.Outcome.ALERTE, id);
    return new AlertStore.Processed(AlertStore.Outcome.ALERTE, id);
  }
}
