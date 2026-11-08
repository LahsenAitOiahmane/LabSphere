package com.labsphere.stock.domain;

public final class StockException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    INVALID_TRANSITION,
    UNAVAILABLE
  }

  private final Kind kind;

  public StockException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }

  public static StockException invalid(String message) {
    return new StockException(Kind.INVALID_INPUT, message);
  }

  public static StockException conflict(String message) {
    return new StockException(Kind.CONFLICT, message);
  }
}
