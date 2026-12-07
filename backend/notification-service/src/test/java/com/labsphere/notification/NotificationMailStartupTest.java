package com.labsphere.notification;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.notification.adapter.out.mail.SmtpMailSender;
import com.labsphere.notification.application.MailSender;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * With e-mail enabled and an SMTP server configured, Spring Boot also creates its own JavaMail
 * bean: both must coexist, and alerts must go through the real SMTP adapter.
 */
@SpringBootTest(
    properties = {
      "labsphere.notification.mail.enabled=true",
      "labsphere.notification.mail.from=labsphere@lab.example",
      "spring.mail.host=127.0.0.1",
      "spring.mail.port=1025",
      "labsphere.notification.delivery-delay-ms=3600000"
    })
class NotificationMailStartupTest extends PostgresFixture {
  @Autowired private MailSender alerts;
  @Autowired private JavaMailSender smtp;
  @MockitoBean private JwtDecoder decoder;

  @Test
  void startsWithRealSmtpAndBootMailSender() {
    assertThat(alerts).isInstanceOf(SmtpMailSender.class);
    assertThat(smtp).isNotNull();
  }
}
