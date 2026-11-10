package com.labsphere.stock.domain;

import java.math.BigDecimal;

/** Editable product data. Chemical safety data is required for, and limited to, chemicals. */
public record ProductDetails(
    String reference,
    String name,
    Type type,
    String unit,
    String manufacturerReference,
    String location,
    BigDecimal minimumStock,
    Chemical chemical) {

  public enum Type {
    CHIMIQUE,
    CONSOMMABLE,
    PIECE_DETACHEE
  }

  /** Hazard information shown wherever the product is handled. */
  public record Chemical(
      String formula,
      String casNumber,
      String hazardPictograms,
      String storageClass,
      String incompatibilities,
      Long safetyDataSheetId) {
    public Chemical {
      formula = Values.optional(formula, 80);
      casNumber = Values.optional(casNumber, 20);
      hazardPictograms = Values.optional(hazardPictograms, 500);
      storageClass = Values.optional(storageClass, 40);
      incompatibilities = Values.optional(incompatibilities, 2000);
      if (casNumber != null && !validCas(casNumber))
        throw StockException.invalid("Numéro CAS invalide.");
      if (safetyDataSheetId != null) Values.positive(safetyDataSheetId);
    }

    /** CAS registry number: digits-digits-check digit, with its checksum verified. */
    static boolean validCas(String cas) {
      if (!cas.matches("[0-9]{2,7}-[0-9]{2}-[0-9]")) return false;
      String digits = cas.replace("-", "");
      int check = digits.charAt(digits.length() - 1) - '0';
      int sum = 0;
      for (int i = digits.length() - 2, weight = 1; i >= 0; i--, weight++) {
        sum += (digits.charAt(i) - '0') * weight;
      }
      return sum % 10 == check;
    }
  }

  public ProductDetails {
    reference = Values.required(reference, 60);
    name = Values.required(name, 200);
    if (type == null) throw StockException.invalid("Le type de produit est obligatoire.");
    unit = unit == null || unit.isBlank() ? "unite" : Values.required(unit, 20);
    manufacturerReference = Values.optional(manufacturerReference, 80);
    location = Values.optional(location, 120);
    minimumStock = Quantities.nonNegative(minimumStock == null ? BigDecimal.ZERO : minimumStock);
    if (type != Type.CHIMIQUE && chemical != null)
      throw StockException.invalid(
          "Les données chimiques concernent uniquement les produits chimiques.");
  }
}
