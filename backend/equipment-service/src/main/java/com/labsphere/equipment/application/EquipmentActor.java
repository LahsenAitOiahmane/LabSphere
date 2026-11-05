package com.labsphere.equipment.application;

import com.labsphere.equipment.domain.EquipmentException;
import java.util.Set;

public record EquipmentActor(String subject, Set<String> roles, Set<String> poles) {
  public EquipmentActor {
    roles = Set.copyOf(roles);
    poles = Set.copyOf(poles);
    if (subject == null || subject.isBlank() || subject.length() > 255) deny();
  }

  public boolean globalRead() {
    return roles.contains("DIRECTEUR") || roles.contains("QUALITE");
  }

  public boolean canRead(String pole) {
    return globalRead() || poles.contains(pole);
  }

  public void requireRead() {
    if (roles.stream()
            .noneMatch(
                Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN", "UTILISATEUR")
                    ::contains)
        || (!globalRead() && poles.isEmpty())) deny();
  }

  public void requireWrite(String pole) {
    if (!(roles.contains("DIRECTEUR")
        || (roles.contains("RESPONSABLE_POLE") && poles.contains(pole)))) deny();
  }

  public void requireDirector() {
    if (!roles.contains("DIRECTEUR")) deny();
  }

  private static void deny() {
    throw new EquipmentException(EquipmentException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
