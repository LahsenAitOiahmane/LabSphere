package com.labsphere.calibration.domain;

import java.time.LocalDate;

/** Reference standard (étalon). Traceability requires it to be valid on the calibration date. */
public record Standard(
    long id,
    String reference,
    String designation,
    String manufacturer,
    String certificateNumber,
    String calibrationBody,
    LocalDate validUntil,
    boolean active) {
  public Standard {
    reference = Values.required(reference, 60);
    designation = Values.required(designation, 200);
    manufacturer = Values.optional(manufacturer, 120);
    certificateNumber = Values.optional(certificateNumber, 80);
    calibrationBody = Values.optional(calibrationBody, 150);
    if (validUntil == null) throw CalibrationException.invalid("Date de validité obligatoire.");
  }

  public void requireUsableOn(LocalDate date) {
    if (!active || validUntil.isBefore(date)) {
      throw CalibrationException.invalid(
          "L’étalon " + reference + " n’est pas valide à la date de l’étalonnage.");
    }
  }
}
