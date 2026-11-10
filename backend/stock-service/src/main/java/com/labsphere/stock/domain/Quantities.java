package com.labsphere.stock.domain;

import java.math.BigDecimal;

/** Stock quantities: NUMERIC(14,3), never negative, three decimals at most. */
public final class Quantities {
  public static final int SCALE = 3;
  private static final BigDecimal MAX = new BigDecimal("99999999999.999");

  private Quantities() {}

  /** A strictly positive quantity to receive, consume or allocate. */
  public static BigDecimal positive(BigDecimal value) {
    if (value == null || value.signum() <= 0) {
      throw StockException.invalid("Quantité strictement positive requise.");
    }
    return bounded(value);
  }

  /** A non-negative threshold or balance. */
  public static BigDecimal nonNegative(BigDecimal value) {
    if (value == null || value.signum() < 0) {
      throw StockException.invalid("Quantité positive ou nulle requise.");
    }
    return bounded(value);
  }

  /** A signed, non-zero adjustment delta. */
  public static BigDecimal delta(BigDecimal value) {
    if (value == null || value.signum() == 0) {
      throw StockException.invalid("L’ajustement doit être non nul.");
    }
    return bounded(value);
  }

  private static BigDecimal bounded(BigDecimal value) {
    if (value.stripTrailingZeros().scale() > SCALE || value.abs().compareTo(MAX) > 0) {
      throw StockException.invalid("Quantité hors format (3 décimales maximum).");
    }
    return value;
  }
}
