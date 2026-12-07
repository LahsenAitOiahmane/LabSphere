package com.labsphere.notification.adapter.out.mail;

import com.labsphere.notification.application.MailSender;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

/** Plain-text e-mail over SMTP. Server errors are reduced to a short code; nothing is logged. */
public final class SmtpMailSender implements MailSender {
  private final JavaMailSender smtp;
  private final String from;

  public SmtpMailSender(JavaMailSender smtp, String from) {
    if (from == null || !from.matches("[^@\\s]+@[^@\\s]+")) {
      throw new IllegalStateException("labsphere.notification.mail.from must be an address");
    }
    this.smtp = smtp;
    this.from = from;
  }

  @Override
  public void send(String to, String subject, String body) {
    var message = new SimpleMailMessage();
    message.setFrom(from);
    message.setTo(to);
    message.setSubject(subject.replaceAll("[\\r\\n]", " "));
    message.setText(body);
    try {
      smtp.send(message);
    } catch (MailAuthenticationException error) {
      throw new MailFailure("SMTP_AUTH");
    } catch (MailSendException error) {
      throw new MailFailure("SMTP_SEND");
    } catch (MailException error) {
      throw new MailFailure("SMTP_ERROR");
    }
  }
}
