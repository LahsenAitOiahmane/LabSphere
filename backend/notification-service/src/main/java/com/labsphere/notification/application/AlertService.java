package com.labsphere.notification.application;

import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.NotificationException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** In-app alerts and e-mail preferences. */
@Service
public class AlertService {
  private final AlertStore store;

  public record Preferences(boolean email, String address) {}

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public AlertService(AlertStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true)
  public NotificationPage<Alert> search(
      AlertStatus status, AlertLevel level, int page, int size, NotificationActor actor) {
    actor.requireRead();
    return store.search(
        new AlertStore.Search(status, level, actor.globalRead(), actor.poles(), page, size));
  }

  @Transactional(readOnly = true)
  public Alert get(long id, NotificationActor actor) {
    actor.requireRead();
    return visible(store.find(id), actor);
  }

  @Transactional
  public Alert acknowledge(long id, long expectedVersion, NotificationActor actor) {
    actor.requireRead();
    Alert before = visible(store.lock(id), actor);
    actor.requireAcknowledge(before);
    before.requireAcknowledgeable(expectedVersion);
    Alert after = store.acknowledge(id, actor.subject());
    store.audit("Alert", id, "ACKNOWLEDGE", before, after, actor.subject());
    return after;
  }

  @Transactional(readOnly = true)
  public Preferences preferences(NotificationActor actor) {
    actor.requireRead();
    return store
        .subscription(actor.subject())
        .map(s -> new Preferences(s.active(), s.email()))
        .orElse(new Preferences(false, null));
  }

  /**
   * Opting in records the verified address from the token and the caller's current scope; the
   * address is never taken from the request body.
   */
  @Transactional
  public Preferences updatePreferences(boolean email, NotificationActor actor) {
    actor.requireRead();
    if (!email) {
      store
          .subscription(actor.subject())
          .ifPresent(
              s ->
                  store.saveSubscription(
                      actor.subject(), s.email(), actor.globalRead(), actor.poles(), false));
      return preferences(actor);
    }
    actor.requireSubscribe();
    String address = actor.email();
    if (!actor.emailVerified()
        || address == null
        || address.length() > 254
        || !address.matches("[^@\\s]+@[^@\\s]+")) {
      throw NotificationException.invalid(
          "Une adresse e-mail vérifiée dans votre compte est nécessaire.");
    }
    store.saveSubscription(actor.subject(), address, actor.globalRead(), actor.poles(), true);
    store.audit(
        "Subscription", 0, "EMAIL_ON", null, address.replaceAll(".+@", "*@"), actor.subject());
    return new Preferences(true, address);
  }

  private static Alert visible(Optional<Alert> alert, NotificationActor actor) {
    return alert.filter(actor::canSee).orElseThrow(NotificationException::notFound);
  }
}
