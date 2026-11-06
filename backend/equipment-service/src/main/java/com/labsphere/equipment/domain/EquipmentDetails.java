package com.labsphere.equipment.domain;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Pure domain value; no Spring, persistence or HTTP dependency. */
public record EquipmentDetails(
    String name,
    String pole,
    String type,
    EquipmentStatus status,
    String manufacturer,
    String model,
    String serialNumber,
    LocalDate acquisitionDate,
    LocalDate commissionedOn,
    LocalDate warrantyUntil,
    BigDecimal purchasePrice,
    String location,
    String supplier,
    String scientificOwner,
    String technicalOwner) {
  public EquipmentDetails {
    name = required(name, 150);
    pole = code(pole, 10);
    type = code(type, 20);
    manufacturer = optional(manufacturer, 120);
    model = optional(model, 120);
    serialNumber = optional(serialNumber, 120);
    location = optional(location, 255);
    supplier = optional(supplier, 255);
    scientificOwner = optional(scientificOwner, 255);
    technicalOwner = optional(technicalOwner, 255);
    if (status == null) invalid("L’état est obligatoire.");
    if (purchasePrice != null
        && (purchasePrice.signum() < 0
            || purchasePrice.stripTrailingZeros().scale() > 2
            || purchasePrice.compareTo(new BigDecimal("9999999999.99")) > 0)) {
      invalid("Le prix doit être positif ou nul, avec au plus deux décimales.");
    }
    if (acquisitionDate != null
        && commissionedOn != null
        && commissionedOn.isBefore(acquisitionDate)) {
      invalid("La mise en service ne peut pas précéder l’acquisition.");
    }
    if (acquisitionDate != null
        && warrantyUntil != null
        && warrantyUntil.isBefore(acquisitionDate)) {
      invalid("La fin de garantie ne peut pas précéder l’acquisition.");
    }
  }

  public static String code(String value, int maxLength) {
    String result = required(value, maxLength);
    if (!result.matches("[A-Z0-9]+")) invalid("Le code doit contenir uniquement A-Z et 0-9.");
    return result;
  }

  public static String required(String value, int maxLength) {
    String result = optional(value, maxLength);
    if (result == null) invalid("Une valeur obligatoire est absente.");
    return result;
  }

  private static String optional(String value, int maxLength) {
    if (value == null || value.isBlank()) return null;
    String result = value.strip();
    if (result.length() > maxLength) invalid("Une valeur dépasse la longueur autorisée.");
    return result;
  }

  private static void invalid(String message) {
    throw new EquipmentException(EquipmentException.Kind.INVALID_INPUT, message);
  }
}
