package com.labsphere.stock.domain;

import java.math.BigDecimal;
import java.time.Instant;

/** Product aggregate; {@code currentStock} always equals the sum of its lots' availability. */
public record Product(
    long id,
    ProductDetails details,
    BigDecimal currentStock,
    boolean active,
    long version,
    Instant createdAt,
    Instant updatedAt) {

  public StockLevel level() {
    return StockLevel.of(currentStock, details.minimumStock());
  }

  public void requireChange(long expectedVersion) {
    if (version != expectedVersion)
      throw StockException.conflict("Le produit a changé. Rechargez sa fiche.");
    requireActive();
  }

  public void requireActive() {
    if (!active) throw StockException.conflict("Le produit est désactivé.");
  }

  /** Metadata edits never change the type: lots and chemical safety depend on it. */
  public void requireCompatible(ProductDetails replacement) {
    if (replacement.type() != details.type())
      throw StockException.conflict("Le type d’un produit est immuable.");
  }

  public void requireDeactivatable() {
    if (currentStock.signum() != 0)
      throw new StockException(
          StockException.Kind.INVALID_TRANSITION,
          "Un produit encore en stock ne peut pas être désactivé.");
  }
}
