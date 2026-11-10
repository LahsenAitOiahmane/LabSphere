package com.labsphere.calibration.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * One measured point. Deviation = |measured − reference| at scale 6 (HALF_UP), the same formula as
 * the database's generated {@code ecart} column; the point conforms when deviation ≤ tolerance. The
 * declared uncertainty is reported with the result; the CAC decision rule is the simple acceptance
 * rule of the data model (no guard band) until Quality approves another one.
 */
public record Measure(
    String parameter,
    BigDecimal referenceValue,
    BigDecimal measuredValue,
    BigDecimal tolerance,
    String unit,
    BigDecimal uncertainty) {
  public static final int SCALE = 6;
  private static final String VALUE_MAX = "999999999999.999999";
  private static final String TOLERANCE_MAX = "99999999.999999";

  public Measure {
    parameter = Values.required(parameter, 120);
    unit = Values.optional(unit, 20);
    referenceValue = signed(referenceValue);
    measuredValue = signed(measuredValue);
    if (tolerance == null) throw CalibrationException.invalid("La tolérance est obligatoire.");
    tolerance = Values.amount(tolerance, SCALE, TOLERANCE_MAX);
    uncertainty = Values.amount(uncertainty, SCALE, TOLERANCE_MAX);
  }

  public BigDecimal deviation() {
    return measuredValue.subtract(referenceValue).abs().setScale(SCALE, RoundingMode.HALF_UP);
  }

  public boolean conforming() {
    return deviation().compareTo(tolerance) <= 0;
  }

  private static BigDecimal signed(BigDecimal value) {
    if (value == null) throw CalibrationException.invalid("Valeur de mesure obligatoire.");
    if (value.stripTrailingZeros().scale() > SCALE
        || value.abs().compareTo(new BigDecimal(VALUE_MAX)) > 0) {
      throw CalibrationException.invalid("Valeur de mesure hors format (6 décimales maximum).");
    }
    return value;
  }
}
