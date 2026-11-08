package com.labsphere.maintenance.domain;

import java.math.BigDecimal;
import java.util.List;

/** What the technician did, its cost/downtime and the spare parts consumed. */
public record Resolution(
    String actionTaken, BigDecimal cost, BigDecimal downtimeHours, List<PartUsage> parts) {
  public static final int MAX_PARTS = 50;

  public Resolution {
    actionTaken = Values.required(actionTaken, 4000);
    cost = Values.amount(cost, 2, "9999999999.99");
    downtimeHours = Values.amount(downtimeHours, 2, "999999.99");
    parts = parts == null ? List.of() : List.copyOf(parts);
    if (parts.size() > MAX_PARTS)
      throw MaintenanceException.invalid("Trop de pièces déclarées pour une intervention.");
  }

  public record PartUsage(long productId, String reference, BigDecimal quantity) {
    public PartUsage {
      if (productId <= 0) throw MaintenanceException.invalid("Produit de stock obligatoire.");
      reference = Values.optional(reference, 80);
      if (quantity == null
          || quantity.signum() <= 0
          || quantity.stripTrailingZeros().scale() > 3
          || quantity.compareTo(new BigDecimal("999999999.999")) > 0) {
        throw MaintenanceException.invalid("Quantité de pièce strictement positive requise.");
      }
    }
  }
}
