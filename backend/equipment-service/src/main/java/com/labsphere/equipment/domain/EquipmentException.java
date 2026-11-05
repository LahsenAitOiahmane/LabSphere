package com.labsphere.equipment.domain;

public final class EquipmentException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    INVALID_TRANSITION
  }

  private final Kind kind;

  public EquipmentException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }
}
