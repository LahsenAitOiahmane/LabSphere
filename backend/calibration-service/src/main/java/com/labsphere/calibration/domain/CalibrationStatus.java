package com.labsphere.calibration.domain;

import java.util.Set;

/** Workflow M4: BROUILLON → SAISI → EN_VALIDATION → VALIDE | NON_CONFORME. */
public enum CalibrationStatus {
  BROUILLON,
  SAISI,
  EN_VALIDATION,
  VALIDE,
  NON_CONFORME;

  public Set<CalibrationStatus> next() {
    return switch (this) {
      // Measures may be re-entered while the calibration has not been submitted.
      case BROUILLON, SAISI -> Set.of(SAISI);
      case EN_VALIDATION -> Set.of(VALIDE, NON_CONFORME);
      case VALIDE, NON_CONFORME -> Set.of();
    };
  }

  public boolean editable() {
    return this == BROUILLON || this == SAISI;
  }

  public void requireTransitionTo(CalibrationStatus target) {
    if (target == null || !next().contains(target)) {
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION,
          "Transition " + this + " → " + target + " non autorisée.");
    }
  }
}
