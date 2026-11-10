package com.labsphere.calibration.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Authoritative traffic-light engine (unified rule, data model §5.5), for the facts calibration
 * owns: plans, the latest decision and open non-conformities. ROUGE beats ORANGE beats VERT; every
 * reason found is reported. Maintenance/stock inputs join when their events are consumed.
 */
public final class TrafficLight {
  public enum Light {
    VERT,
    ORANGE,
    ROUGE
  }

  public enum Reason {
    CALIBRATION_EXPIRED,
    LAST_CALIBRATION_NON_CONFORME,
    BLOCKING_NON_CONFORMITY,
    CALIBRATION_DUE_SOON,
    OPEN_NON_CONFORMITY
  }

  public record Result(Light light, List<Reason> reasons) {
    public Result {
      reasons = List.copyOf(reasons);
    }
  }

  private TrafficLight() {}

  public static Result evaluate(
      LocalDate today,
      int windowDays,
      List<CalibrationPlan> plans,
      Conformity lastDecision,
      List<NonConformity> nonConformities) {
    List<Reason> red = new ArrayList<>();
    List<Reason> orange = new ArrayList<>();
    for (CalibrationPlan plan : plans) {
      CalibrationPlan.Deadline deadline = plan.deadline(today, windowDays);
      if (deadline == CalibrationPlan.Deadline.EXPIRED) add(red, Reason.CALIBRATION_EXPIRED);
      if (deadline == CalibrationPlan.Deadline.DUE_SOON) add(orange, Reason.CALIBRATION_DUE_SOON);
    }
    if (lastDecision == Conformity.NON_CONFORME) add(red, Reason.LAST_CALIBRATION_NON_CONFORME);
    for (NonConformity nc : nonConformities) {
      if (!nc.open()) continue;
      if (nc.gravity().blocking()) add(red, Reason.BLOCKING_NON_CONFORMITY);
      else add(orange, Reason.OPEN_NON_CONFORMITY);
    }
    List<Reason> reasons = new ArrayList<>(red);
    reasons.addAll(orange);
    Light light = !red.isEmpty() ? Light.ROUGE : !orange.isEmpty() ? Light.ORANGE : Light.VERT;
    return new Result(light, reasons);
  }

  private static void add(List<Reason> reasons, Reason reason) {
    if (!reasons.contains(reason)) reasons.add(reason);
  }
}
