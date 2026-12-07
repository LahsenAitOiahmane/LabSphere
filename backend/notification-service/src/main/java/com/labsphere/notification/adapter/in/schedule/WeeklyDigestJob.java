package com.labsphere.notification.adapter.in.schedule;

import com.labsphere.notification.application.WeeklyDigestService;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "labsphere.notification.mail.enabled", havingValue = "true")
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class WeeklyDigestJob {
  private final WeeklyDigestService service;

  public WeeklyDigestJob(WeeklyDigestService service) {
    this.service = service;
  }

  /**
   * Polling catches a missed Monday while the workstation was switched off; unique week prevents
   * duplicates.
   */
  @Scheduled(
      fixedDelayString = "${labsphere.notification.digest-scan-delay:15m}",
      initialDelayString = "30s")
  public void enqueue() {
    service.enqueueWeek();
  }

  @Scheduled(
      fixedDelayString = "${labsphere.notification.delivery-delay-ms:60000}",
      initialDelayString = "40s")
  public void deliver() {
    service.deliverNext();
  }
}
