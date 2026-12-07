package com.labsphere.maintenance.adapter.in.schedule;

import com.labsphere.maintenance.application.PlanService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Daily J-30 / overdue scan. Reruns are harmless: each deadline is recorded once. */
@Component
public class DeadlineJob {
  private static final Logger LOG = LoggerFactory.getLogger(DeadlineJob.class);
  private final PlanService plans;

  public DeadlineJob(PlanService plans) {
    this.plans = plans;
  }

  @Scheduled(
      cron = "${labsphere.maintenance.deadline-cron}",
      zone = "${labsphere.maintenance.zone}")
  public int run() {
    int recorded = plans.scanDeadlines(plans.today());
    LOG.info("Maintenance deadline scan recorded {} new alert(s)", recorded);
    return recorded;
  }
}
