package com.labsphere.stock.domain;

import java.math.BigDecimal;

/** Threshold classification feeding STOCK_FAIBLE / STOCK_CRITIQUE alerts. */
public enum StockLevel {
  NORMAL,
  FAIBLE,
  CRITIQUE;

  /** CRITIQUE when a tracked product is exhausted, FAIBLE at or below its minimum. */
  public static StockLevel of(BigDecimal current, BigDecimal minimum) {
    if (minimum.signum() == 0) return NORMAL;
    if (current.signum() == 0) return CRITIQUE;
    return current.compareTo(minimum) <= 0 ? FAIBLE : NORMAL;
  }

  /** An alert is raised only when the level gets worse, never on every movement. */
  public boolean worseThan(StockLevel previous) {
    return ordinal() > previous.ordinal();
  }
}
