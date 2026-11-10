package com.labsphere.stock.domain;

import java.math.BigDecimal;
import java.time.Instant;

/** One immutable ledger line. Quantity is signed: + receipt, − consumption, ± adjustment. */
public record Movement(
    long id,
    long productId,
    Long lotId,
    Type type,
    BigDecimal quantity,
    BigDecimal balanceAfter,
    String reason,
    Long interventionId,
    String actor,
    Instant at) {

  public enum Type {
    ENTREE,
    SORTIE,
    AJUSTEMENT
  }
}
