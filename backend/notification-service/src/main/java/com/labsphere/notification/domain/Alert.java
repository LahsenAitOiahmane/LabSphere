package com.labsphere.notification.domain;

import java.time.Instant;

/** A raised alert. {@code pole} is null for laboratory-wide alerts (shared stock). */
public record Alert(
    long id,
    AlertType type,
    AlertLevel level,
    String pole,
    String entityType,
    long entityId,
    String message,
    AlertStatus status,
    String acknowledgedBy,
    Instant acknowledgedAt,
    long version,
    Instant createdAt) {

  public void requireAcknowledgeable(long expectedVersion) {
    if (status == AlertStatus.ACQUITTEE) {
      throw new NotificationException(
          NotificationException.Kind.CONFLICT, "L’alerte est déjà acquittée.");
    }
    if (expectedVersion != version) {
      throw new NotificationException(
          NotificationException.Kind.CONFLICT,
          "L’alerte a été modifiée entre-temps ; rechargez-la.");
    }
  }
}
