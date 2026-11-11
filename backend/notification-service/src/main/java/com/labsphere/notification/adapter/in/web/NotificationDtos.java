package com.labsphere.notification.adapter.in.web;

import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.AlertType;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;

public final class NotificationDtos {
  private NotificationDtos() {}

  public record AlertResponse(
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
    static AlertResponse from(Alert a) {
      return new AlertResponse(
          a.id(),
          a.type(),
          a.level(),
          a.pole(),
          a.entityType(),
          a.entityId(),
          a.message(),
          a.status(),
          a.acknowledgedBy(),
          a.acknowledgedAt(),
          a.version(),
          a.createdAt());
    }
  }

  public record AlertPage(List<AlertResponse> items, long total, int page, int size) {
    public AlertPage {
      items = List.copyOf(items);
    }
  }

  public record PreferencesRequest(@NotNull Boolean email) {}

  public record PreferencesResponse(boolean email, String address) {}
}
