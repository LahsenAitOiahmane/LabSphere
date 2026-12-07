package com.labsphere.maintenance.application;

import com.labsphere.maintenance.domain.MaintenanceException;
import java.util.Set;

/** Authenticated caller: Keycloak subject, platform roles and pole scopes. */
public record MaintenanceActor(String subject, Set<String> roles, Set<String> poles) {
  private static final Set<String> KNOWN =
      Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN", "UTILISATEUR");

  public MaintenanceActor {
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

  /** Costs are hidden from simple users, as purchase prices are in equipment-service. */
  public boolean seesCosts() {
    return roles.stream().anyMatch(role -> !role.equals("UTILISATEUR") && KNOWN.contains(role));
  }

  public void requireRead() {
    if (roles.stream().noneMatch(KNOWN::contains) || (!globalRead() && poles.isEmpty())) deny();
  }

  /** Any member of the pole (or a global reader) may declare a failure. */
  public void requireDeclare(String pole) {
    requireRead();
    if (!canRead(pole)) deny();
  }

  /** Pole managers and the director plan, assign, validate and refuse. */
  public void requireManage(String pole) {
    if (!canManage(pole)) deny();
  }

  public boolean canManage(String pole) {
    return roles.contains("DIRECTEUR")
        || (roles.contains("RESPONSABLE_POLE") && poles.contains(pole));
  }

  public void requireProviderAdmin() {
    if (!(roles.contains("DIRECTEUR") || roles.contains("RESPONSABLE_POLE"))) deny();
  }

  static void deny() {
    throw new MaintenanceException(MaintenanceException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
