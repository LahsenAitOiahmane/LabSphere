package com.labsphere.document.application;

import com.labsphere.document.domain.DocumentException;
import java.util.Set;

public record DocumentActor(String subject, Set<String> roles, Set<String> poles) {
  public DocumentActor {
    roles = Set.copyOf(roles);
    poles = Set.copyOf(poles);
    if (subject == null || subject.isBlank() || subject.length() > 255) throw denied();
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
        || (!globalRead() && poles.isEmpty())) throw denied();
  }

  public void requireWrite(String pole) {
    if (!canRead(pole)
        || !(globalRead() || roles.contains("RESPONSABLE_POLE") || roles.contains("TECHNICIEN")))
      throw denied();
  }

  private static DocumentException denied() {
    return new DocumentException(DocumentException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
