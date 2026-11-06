package com.labsphere.equipment.domain;

import java.util.Set;

public enum EquipmentStatus {
  FONCTIONNEL,
  EN_MAINTENANCE,
  HORS_SERVICE,
  REFORME;

  public void requireTransitionTo(EquipmentStatus next) {
    Set<EquipmentStatus> permitted =
        switch (this) {
          case FONCTIONNEL -> Set.of(EN_MAINTENANCE, HORS_SERVICE);
          case EN_MAINTENANCE -> Set.of(FONCTIONNEL, HORS_SERVICE);
          case HORS_SERVICE -> Set.of(FONCTIONNEL, REFORME);
          case REFORME -> Set.of();
        };
    if (next == null || (next != this && !permitted.contains(next))) {
      throw new EquipmentException(
          EquipmentException.Kind.INVALID_TRANSITION, "Transition d’état non autorisée.");
    }
  }
}
