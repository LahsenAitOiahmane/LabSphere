package com.labsphere.notification.domain;

public final class NotificationException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    UNAVAILABLE
  }

  private final Kind kind;

  public NotificationException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }

  public static NotificationException invalid(String message) {
    return new NotificationException(Kind.INVALID_INPUT, message);
  }

  public static NotificationException notFound() {
    return new NotificationException(Kind.NOT_FOUND, "Alerte introuvable.");
  }
}
