package com.labsphere.notification.application;

import com.labsphere.notification.domain.RetryPolicy;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Sends due e-mails. Rows are claimed with {@code FOR UPDATE SKIP LOCKED}, so two instances never
 * send the same delivery; a failure is retried with growing delays and then marked failed. Delivery
 * is at-least-once: if the database commit fails after a successful send, the e-mail can be sent
 * again on the next run.
 */
@Service
public class DeliveryService {
  static final int BATCH = 20;
  private final AlertStore store;
  private final MailSender mail;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public DeliveryService(AlertStore store, MailSender mail, Clock clock) {
    this.store = store;
    this.mail = mail;
    this.clock = clock;
  }

  /** Returns the number of e-mails sent in this run. */
  @Transactional
  public int deliverDue() {
    Instant now = clock.instant();
    int sent = 0;
    for (AlertStore.Delivery delivery : store.claimDue(now, BATCH)) {
      try {
        mail.send(delivery.to(), subject(delivery), body(delivery));
        store.markSent(delivery.id(), now);
        sent++;
      } catch (MailSender.MailFailure failure) {
        int attempts = delivery.attempts() + 1;
        var next = RetryPolicy.nextAttempt(attempts, now);
        if (next.isPresent()) {
          store.markRetry(delivery.id(), attempts, next.get(), failure.code());
        } else {
          store.markFailed(delivery.id(), attempts, failure.code());
        }
      }
    }
    return sent;
  }

  static String subject(AlertStore.Delivery delivery) {
    return "[LabSphere] "
        + delivery.level()
        + " — "
        + delivery.type().name().replace('_', ' ').toLowerCase(Locale.ROOT);
  }

  static String body(AlertStore.Delivery delivery) {
    return delivery.message()
        + "\n\nConsultez et acquittez l’alerte dans LabSphere."
        + "\nVous recevez ce message car vous avez activé les alertes par e-mail.";
  }
}
