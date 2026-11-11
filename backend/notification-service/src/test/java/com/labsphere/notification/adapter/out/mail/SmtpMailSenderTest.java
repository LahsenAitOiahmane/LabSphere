package com.labsphere.notification.adapter.out.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.labsphere.notification.application.MailSender;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class SmtpMailSenderTest {
  @Test
  void sendsPlainTextWithASingleLineSubject() {
    JavaMailSender smtp = mock(JavaMailSender.class);
    new SmtpMailSender(smtp, "labsphere@lab.example")
        .send("tech@lab.example", "[LabSphere] ROUGE\r\nBcc: evil@example.com", "Corps");
    var sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
    verify(smtp).send(sent.capture());
    assertThat(sent.getValue().getFrom()).isEqualTo("labsphere@lab.example");
    assertThat(sent.getValue().getTo()).containsExactly("tech@lab.example");
    assertThat(sent.getValue().getSubject()).doesNotContain("\r", "\n");
    assertThat(sent.getValue().getText()).isEqualTo("Corps");
  }

  @Test
  void serverErrorsBecomeShortCodes() {
    JavaMailSender smtp = mock(JavaMailSender.class);
    var sender = new SmtpMailSender(smtp, "labsphere@lab.example");
    doThrow(new MailAuthenticationException("bad password for user x"))
        .when(smtp)
        .send(any(SimpleMailMessage.class));
    assertCode(sender, "SMTP_AUTH");
    doThrow(new MailSendException("550 mailbox unavailable"))
        .when(smtp)
        .send(any(SimpleMailMessage.class));
    assertCode(sender, "SMTP_SEND");
    assertThatThrownBy(() -> new SmtpMailSender(smtp, "not an address"))
        .isInstanceOf(IllegalStateException.class);
  }

  private static void assertCode(SmtpMailSender sender, String code) {
    assertThatThrownBy(() -> sender.send("a@lab.example", "s", "b"))
        .isInstanceOfSatisfying(
            MailSender.MailFailure.class, failure -> assertThat(failure.code()).isEqualTo(code));
  }
}
