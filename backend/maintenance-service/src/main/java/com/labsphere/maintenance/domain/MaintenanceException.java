package com.labsphere.maintenance.domain;

public final class MaintenanceException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    INVALID_TRANSITION,
    UNAVAILABLE
  }

  private final Kind kind;

  public MaintenanceException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }

  public static MaintenanceException invalid(String message) {
    return new MaintenanceException(Kind.INVALID_INPUT, message);
  }

  public static MaintenanceException conflict(String message) {
    return new MaintenanceException(Kind.CONFLICT, message);
  }
}
