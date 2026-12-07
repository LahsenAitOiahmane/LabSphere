package com.labsphere.maintenance.domain;

import java.util.Set;

/** Workflow M3: DECLAREE → PRISE_EN_CHARGE → EN_COURS → RESOLUE → VALIDEE. */
public enum InterventionStatus {
  DECLAREE,
  PRISE_EN_CHARGE,
  EN_COURS,
  RESOLUE,
  VALIDEE,
  ANNULEE;

  public Set<InterventionStatus> next() {
    return switch (this) {
      case DECLAREE -> Set.of(PRISE_EN_CHARGE, ANNULEE);
      case PRISE_EN_CHARGE -> Set.of(EN_COURS);
      case EN_COURS -> Set.of(RESOLUE);
      case RESOLUE -> Set.of(VALIDEE, EN_COURS);
      case VALIDEE, ANNULEE -> Set.of();
    };
  }

  public void requireTransitionTo(InterventionStatus target) {
    if (target == null || !next().contains(target)) {
      throw new MaintenanceException(
          MaintenanceException.Kind.INVALID_TRANSITION,
          "Transition " + this + " → " + target + " non autorisée.");
    }
  }

  public boolean terminal() {
    return next().isEmpty();
  }
}
