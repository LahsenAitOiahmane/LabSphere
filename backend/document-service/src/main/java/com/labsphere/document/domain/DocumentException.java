package com.labsphere.document.domain;

public class DocumentException extends RuntimeException {
  public enum Kind {
    INVALID_INPUT,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT,
    UNAVAILABLE
  }

  private final Kind kind;

  public DocumentException(Kind kind, String message) {
    super(message);
    this.kind = kind;
  }

  public Kind kind() {
    return kind;
  }

  public static DocumentException invalid(String message) {
    return new DocumentException(Kind.INVALID_INPUT, message);
  }
}
