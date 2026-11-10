package com.labsphere.stock.application;

import com.labsphere.stock.domain.StockException;
import java.util.Set;

/**
 * Authenticated caller. Stock is shared by the whole laboratory (no pole column in the data model):
 * every platform role reads it; technicians and managers move it; managers own the catalogue and
 * corrections.
 */
public record StockActor(String subject, Set<String> roles, Set<String> poles) {
  private static final Set<String> KNOWN =
      Set.of("DIRECTEUR", "QUALITE", "RESPONSABLE_POLE", "TECHNICIEN", "UTILISATEUR");

  public StockActor {
    roles = Set.copyOf(roles);
    poles = Set.copyOf(poles);
    if (subject == null || subject.isBlank() || subject.length() > 255) deny();
  }

  public void requireRead() {
    if (roles.stream().noneMatch(KNOWN::contains)) deny();
  }

  /** Receipts, consumptions and intervention part usage. */
  public void requireHandle() {
    if (!(manager() || roles.contains("TECHNICIEN"))) deny();
  }

  /** Catalogue changes and inventory corrections. */
  public void requireManage() {
    if (!manager()) deny();
  }

  private boolean manager() {
    return roles.contains("DIRECTEUR") || roles.contains("RESPONSABLE_POLE");
  }

  static void deny() {
    throw new StockException(StockException.Kind.FORBIDDEN, "Accès non autorisé.");
  }
}
