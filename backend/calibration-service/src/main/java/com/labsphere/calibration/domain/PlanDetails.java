package com.labsphere.calibration.domain;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Editable part of a calibration plan. */
public record PlanDetails(
    String calibrationType,
    String parameter,
    Long standardId,
    BigDecimal tolerance,
    String unit,
    int periodicityDays,
    LocalDate nextDueDate) {
  public PlanDetails {
    calibrationType = Values.code(calibrationType, 20);
    parameter = Values.required(parameter, 120);
    unit = Values.optional(unit, 20);
    if (standardId != null) Values.positive(standardId);
    if (tolerance == null) throw CalibrationException.invalid("La tolérance est obligatoire.");
    tolerance = Values.amount(tolerance, Measure.SCALE, "99999999.999999");
    if (periodicityDays < 1 || periodicityDays > 3650)
      throw CalibrationException.invalid(
          "La périodicité doit être comprise entre 1 et 3650 jours.");
    if (nextDueDate == null) throw CalibrationException.invalid("Prochaine échéance obligatoire.");
  }

  /** A conforming calibration restarts the cycle at its computed next date. */
  public PlanDetails rescheduledTo(LocalDate next) {
    return new PlanDetails(
        calibrationType, parameter, standardId, tolerance, unit, periodicityDays, next);
  }
}
