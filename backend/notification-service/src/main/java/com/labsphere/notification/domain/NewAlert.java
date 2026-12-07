package com.labsphere.notification.domain;

/** An alert derived from an event, before it is stored. */
public record NewAlert(
    AlertType type,
    AlertLevel level,
    String pole,
    String entityType,
    long entityId,
    String message,
    String deduplicationKey) {
  public NewAlert {
    if (type == null || level == null) throw NotificationException.invalid("Alerte invalide.");
    if (pole != null && !pole.matches("[A-Z0-9]{1,10}")) {
      throw NotificationException.invalid("Pôle invalide.");
    }
    if (entityId <= 0) throw NotificationException.invalid("Entité invalide.");
    message = AlertRules.clean(message, 400);
    deduplicationKey = AlertRules.clean(deduplicationKey, 160);
  }
}
