package com.labsphere.notification.adapter.in.schedule;

import com.labsphere.notification.application.DeliveryService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Sends due e-mails every minute when e-mail delivery is enabled. */
@Component
public class DeliveryJob {
  private final DeliveryService deliveries;
  private final boolean enabled;

  public DeliveryJob(
      DeliveryService deliveries,
      @Value("${labsphere.notification.mail.enabled:false}") boolean enabled) {
    this.deliveries = deliveries;
    this.enabled = enabled;
  }

  @Scheduled(
      fixedDelayString = "${labsphere.notification.delivery-delay-ms:60000}",
      initialDelayString = "${labsphere.notification.delivery-delay-ms:60000}")
  public void run() {
    if (enabled) deliveries.deliverDue();
  }
}
