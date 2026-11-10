package com.labsphere.stock.adapter.in.schedule;

import com.labsphere.stock.application.ExpiryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Daily expiry scan; reruns are harmless (one alert per lot, date and kind). */
@Component
public class ExpiryJob {
  private static final Logger LOG = LoggerFactory.getLogger(ExpiryJob.class);
  private final ExpiryService expiry;

  public ExpiryJob(ExpiryService expiry) {
    this.expiry = expiry;
  }

  @Scheduled(cron = "${labsphere.stock.expiry-cron}", zone = "${labsphere.stock.zone}")
  public int run() {
    int recorded = expiry.scan(expiry.today());
    LOG.info("Stock expiry scan recorded {} new alert(s)", recorded);
    return recorded;
  }
}
