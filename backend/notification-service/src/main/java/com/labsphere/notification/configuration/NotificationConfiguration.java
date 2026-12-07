package com.labsphere.notification.configuration;

import com.labsphere.notification.adapter.out.mail.SmtpMailSender;
import com.labsphere.notification.application.MailSender;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class NotificationConfiguration {
  @Bean
  Clock clock() {
    return Clock.systemUTC();
  }

  /**
   * SMTP only when explicitly enabled; then a configured server ({@code spring.mail.host}) and a
   * sender address are mandatory, and startup fails otherwise. When disabled, no e-mail is queued
   * and this sender is never called.
   */
  @Bean
  MailSender alertMailSender(
      @Value("${labsphere.notification.mail.enabled:false}") boolean enabled,
      @Value("${labsphere.notification.mail.from:}") String from,
      ObjectProvider<JavaMailSender> smtp) {
    if (!enabled) {
      return (to, subject, body) -> {
        throw new MailSender.MailFailure("MAIL_DISABLED");
      };
    }
    JavaMailSender server = smtp.getIfAvailable();
    if (server == null) {
      throw new IllegalStateException("E-mail enabled but spring.mail.host is not configured");
    }
    return new SmtpMailSender(server, from);
  }
}
