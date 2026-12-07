package com.labsphere.notification.application;

import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.NotificationException;
import java.util.Set;

/**
 * Authenticated caller: Keycloak subject, platform roles, pole scopes and the e-mail address from
 * the token (used only when Keycloak marks it verified).
 */
public record NotificationActor(
    String subject, Set<String> roles, Set<String> poles, String email, boolean emailVerified) {
  private static final Set<String> KNOWN =
      Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN", "UTILISATEUR");
  private static final Set<String> OPERATIONAL =
      Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN");

  public NotificationActor {
    roles = Set.copyOf(roles);
    poles = Set.copyOf(poles);
    if (subject == null || subject.isBlank() || subject.length() > 255) deny();
  }

  public boolean globalRead() {
    return roles.contains("DIRECTEUR") || roles.contains("QUALITE");
  }

  public void requireRead() {
    if (roles.stream().noneMatch(KNOWN::contains)) deny();
  }

  /** Laboratory-wide alerts (shared stock) are visible to every platform role. */
  public boolean canSee(Alert alert) {
    return roles.stream().anyMatch(KNOWN::contains)
        && (globalRead() || alert.pole() == null || poles.contains(alert.pole()));
  }

  public void requireAcknowledge(Alert alert) {
    boolean manager =
        roles.contains("RESPONSABLE_POLE")
            && (alert.pole() == null || poles.contains(alert.pole()));
    if (!(manager || globalRead())) deny();
  }

  /** Only people who act on alerts may receive them by e-mail. */
  public void requireSubscribe() {
    if (roles.stream().noneMatch(OPERATIONAL::contains)) deny();
  }

  static void deny() {
    throw new NotificationException(NotificationException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
