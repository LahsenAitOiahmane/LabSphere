package com.labsphere.notification.application;

/** Outbound port for e-mail (SMTP in deployment). Plain text only. */
public interface MailSender {
  /** A failed send, with a short code that is safe to store (never the server's message). */
  final class MailFailure extends RuntimeException {
    private static final long serialVersionUID = 1L;
    private final String code;

    public MailFailure(String code) {
      super(code);
      this.code = code;
    }

    public String code() {
      return code;
    }
  }

  void send(String to, String subject, String body);
}
