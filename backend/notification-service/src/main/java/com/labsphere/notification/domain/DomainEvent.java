package com.labsphere.notification.domain;

import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.Map;
import java.util.UUID;

/** A domain event as published by another service's outbox ({@code id}, type and payload). */
@SuppressFBWarnings(
    value = "EI_EXPOSE_REP",
    justification = "The compact constructor stores an unmodifiable copy of the payload.")
public record DomainEvent(UUID eventId, String type, Map<String, Object> payload) {
  public DomainEvent {
    if (eventId == null)
      throw NotificationException.invalid("Identifiant d’événement obligatoire.");
    if (type == null || !type.matches("[A-Za-z]+(\\.[A-Z_]+)?\\.v[0-9]+")) {
      throw NotificationException.invalid("Type d’événement invalide.");
    }
    payload =
        payload == null
            ? Map.of()
            : java.util.Collections.unmodifiableMap(new java.util.LinkedHashMap<>(payload));
  }
}
