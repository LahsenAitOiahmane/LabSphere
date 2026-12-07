package com.labsphere.notification.application;

import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.AlertType;
import com.labsphere.notification.domain.NewAlert;
import com.labsphere.notification.domain.NotificationException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Persistence port; one transaction per use case. */
public interface AlertStore {
  enum Outcome {
    ALERTE,
    DOUBLON,
    IGNORE
  }

  record Processed(Outcome outcome, Long alertId) {}

  record Search(
      AlertStatus status, AlertLevel level, boolean global, Set<String> poles, int page, int size) {
    public Search {
      poles = Set.copyOf(poles);
      if (page < 1 || size < 1 || size > 100) {
        throw NotificationException.invalid("Pagination invalide.");
      }
    }
  }

  record Subscription(String subject, String email, boolean active) {}

  record Delivery(
      long id, String to, int attempts, AlertType type, AlertLevel level, String message) {}

  void lockKey(String key);

  Optional<Processed> processed(UUID eventId);

  void recordEvent(UUID eventId, String type, Outcome outcome, Long alertId);

  /** Empty when an alert with the same deduplication key already exists. */
  Optional<Long> insertAlert(NewAlert alert);

  Optional<Long> alertIdByKey(String key);

  /** Queues one e-mail per active subscriber in scope; existing deliveries are kept. */
  int queueDeliveries(long alertId, String pole);

  Optional<Alert> find(long id);

  Optional<Alert> lock(long id);

  Alert acknowledge(long id, String actor);

  NotificationPage<Alert> search(Search search);

  Optional<Subscription> subscription(String subject);

  void saveSubscription(
      String subject, String email, boolean global, Set<String> poles, boolean active);

  /** Due deliveries, locked so that concurrent workers never pick the same row. */
  List<Delivery> claimDue(Instant now, int limit);

  void markSent(long deliveryId, Instant at);

  void markRetry(long deliveryId, int attempts, Instant next, String error);

  void markFailed(long deliveryId, int attempts, String error);

  void audit(String entity, long id, String action, Object before, Object after, String actor);
}
