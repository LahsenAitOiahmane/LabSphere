package com.labsphere.maintenance.domain;

import java.math.BigDecimal;

/** Boundary normalisation shared by the maintenance aggregates. */
public final class Values {
  private Values() {}

  public static String required(String value, int maxLength) {
    String result = optional(value, maxLength);
    if (result == null) throw MaintenanceException.invalid("Une valeur obligatoire est absente.");
    return result;
  }

  public static String optional(String value, int maxLength) {
    if (value == null || value.isBlank()) return null;
    String result = value.strip();
    if (result.length() > maxLength)
      throw MaintenanceException.invalid("Une valeur dépasse la longueur autorisée.");
    return result;
  }

  public static String code(String value, int maxLength) {
    String result = required(value, maxLength);
    if (!result.matches("[A-Z0-9]+"))
      throw MaintenanceException.invalid("Le code doit contenir uniquement A-Z et 0-9.");
    return result;
  }

  /** Non-negative decimal with a bounded scale and magnitude; {@code null} stays absent. */
  public static BigDecimal amount(BigDecimal value, int scale, String max) {
    if (value == null) return null;
    if (value.signum() < 0
        || value.stripTrailingZeros().scale() > scale
        || value.compareTo(new BigDecimal(max)) > 0) {
      throw MaintenanceException.invalid(
          "Montant ou durée invalide : positif, au plus " + scale + " décimales.");
    }
    return value;
  }

  public static long positive(Long value) {
    if (value == null || value <= 0)
      throw MaintenanceException.invalid("Identifiant positif obligatoire.");
    return value;
  }
}
