package com.labsphere.calibration.domain;

public final class CalibrationException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    INVALID_TRANSITION,
    UNAVAILABLE
  }

  private final Kind kind;

  public CalibrationException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }

  public static CalibrationException invalid(String message) {
    return new CalibrationException(Kind.INVALID_INPUT, message);
  }

  public static CalibrationException conflict(String message) {
    return new CalibrationException(Kind.CONFLICT, message);
  }
}
