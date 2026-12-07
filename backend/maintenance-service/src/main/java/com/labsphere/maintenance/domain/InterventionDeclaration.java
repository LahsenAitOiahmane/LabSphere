package com.labsphere.maintenance.domain;

import java.time.Instant;

/** A new failure or preventive work declaration, validated before any persistence. */
public record InterventionDeclaration(
    long equipmentId,
    Long planId,
    InterventionType type,
    Criticality criticality,
    Instant failureAt,
    String description) {
  public InterventionDeclaration {
    if (equipmentId <= 0) throw MaintenanceException.invalid("Équipement obligatoire.");
    if (type == null) throw MaintenanceException.invalid("Le type est obligatoire.");
    if (criticality == null) criticality = Criticality.MOYENNE;
    description = Values.required(description, 4000);
    if ((type == InterventionType.PREVENTIVE) != (planId != null)) {
      throw MaintenanceException.invalid(
          "Une intervention préventive exige un plan ; une corrective n’en a pas.");
    }
    if (planId != null) Values.positive(planId);
  }

  public void requireFailureNotAfter(Instant now) {
    if (failureAt != null && failureAt.isAfter(now)) {
      throw MaintenanceException.invalid("La date de panne ne peut pas être dans le futur.");
    }
  }
}
