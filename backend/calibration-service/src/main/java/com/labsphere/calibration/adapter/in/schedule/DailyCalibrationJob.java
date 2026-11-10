package com.labsphere.calibration.adapter.in.schedule;

import com.labsphere.calibration.application.PlanService;
import com.labsphere.calibration.application.StatusService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Daily J-30 / expired scan, then a traffic-light refresh (deadlines move with time even when
 * nothing else changes). Reruns are harmless.
 */
@Component
public class DailyCalibrationJob {
  private static final Logger LOG = LoggerFactory.getLogger(DailyCalibrationJob.class);
  private final PlanService plans;
  private final StatusService status;

  public DailyCalibrationJob(PlanService plans, StatusService status) {
    this.plans = plans;
    this.status = status;
  }

  @Scheduled(
      cron = "${labsphere.calibration.deadline-cron}",
      zone = "${labsphere.calibration.zone}")
  public int run() {
    int alerts = plans.scanDeadlines(plans.today());
    int refreshed = status.recomputeAll();
    LOG.info(
        "Calibration daily job: {} new deadline alert(s), {} status(es) refreshed",
        alerts,
        refreshed);
    return alerts;
  }
}
