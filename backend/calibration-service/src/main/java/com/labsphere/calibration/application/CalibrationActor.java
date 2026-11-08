package com.labsphere.calibration.application;

import com.labsphere.calibration.domain.CalibrationException;
import java.util.Set;

/** Authenticated caller: Keycloak subject, platform roles and pole scopes. */
public record CalibrationActor(String subject, Set<String> roles, Set<String> poles) {
  private static final Set<String> KNOWN =
      Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN", "UTILISATEUR");

  public CalibrationActor {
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
    if (roles.stream().noneMatch(KNOWN::contains) || (!globalRead() && poles.isEmpty())) deny();
  }

  public boolean quality() {
    return roles.contains("QUALITE");
  }

  /** Plans and non-conformities: quality, the director, or the pole manager. */
  public boolean canPlan(String pole) {
    return globalRead() || (roles.contains("RESPONSABLE_POLE") && poles.contains(pole));
  }

  /** Recording calibrations: anyone who plans, plus technicians of the pole. */
  public boolean canOperate(String pole) {
    return canPlan(pole) || (roles.contains("TECHNICIEN") && poles.contains(pole));
  }

  public void requirePlan(String pole) {
    if (!canPlan(pole)) deny();
  }

  public void requireOperate(String pole) {
    if (!canOperate(pole)) deny();
  }

  /** Only Quality signs conformity and runs the NC workflow (MFA enforced by Keycloak). */
  public void requireQuality() {
    if (!quality()) deny();
  }

  public void requireStandardsAdmin() {
    if (!globalRead()) deny();
  }

  static void deny() {
    throw new CalibrationException(CalibrationException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
