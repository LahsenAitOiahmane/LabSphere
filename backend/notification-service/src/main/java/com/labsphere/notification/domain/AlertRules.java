package com.labsphere.notification.domain;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Which events raise which alert. Producers already deduplicate deadlines (one event per plan, due
 * date and kind) and only emit stock events when the level gets worse; the deduplication key here
 * makes a redelivered or replayed event harmless as well.
 */
public final class AlertRules {
  private AlertRules() {}

  public static Optional<NewAlert> alertFor(DomainEvent event) {
    Map<String, Object> p = event.payload();
    return switch (event.type()) {
      case "MaintenancePlan.DUE_SOON.v1" ->
          plan(
              p,
              AlertType.MAINTENANCE_J30,
              AlertLevel.ORANGE,
              "MaintenancePlan",
              "nextDate",
              "Maintenance préventive %s à réaliser avant le %s.");
      case "MaintenancePlan.OVERDUE.v1" ->
          plan(
              p,
              AlertType.MAINTENANCE_DEPASSEE,
              AlertLevel.ROUGE,
              "MaintenancePlan",
              "nextDate",
              "Maintenance préventive %s en retard (échéance du %s).");
      case "CalibrationPlan.DUE_SOON.v1" ->
          plan(
              p,
              AlertType.ETALONNAGE_J30,
              AlertLevel.ORANGE,
              "CalibrationPlan",
              "nextDueDate",
              "Étalonnage %s à réaliser avant le %s.");
      case "CalibrationPlan.EXPIRED.v1" ->
          plan(
              p,
              AlertType.ETALONNAGE_EXPIRE,
              AlertLevel.ROUGE,
              "CalibrationPlan",
              "nextDueDate",
              "Étalonnage %s expiré depuis le %s.");
      case "StockSousSeuil.v1" -> stock(event);
      case "LotPeremption.SOON.v1" -> lot(p, AlertType.PEREMPTION_PROCHE, AlertLevel.ORANGE);
      case "LotPeremption.EXPIRED.v1" -> lot(p, AlertType.PEREMPTION_DEPASSEE, AlertLevel.ROUGE);
      case "Intervention.DECLAREE.v1" -> breakdown(p);
      case "NonConformite.OUVERTE.v1" -> nonConformity(p);
      default -> Optional.empty();
    };
  }

  private static Optional<NewAlert> plan(
      Map<String, Object> p,
      AlertType type,
      AlertLevel level,
      String entity,
      String dateField,
      String template) {
    long planId = id(p, "planId");
    String due = text(p, dateField);
    String label = p.containsKey("code") ? text(p, "code") : text(p, "calibrationType");
    return Optional.of(
        new NewAlert(
            type,
            level,
            pole(p),
            entity,
            planId,
            template.formatted(label + " (équipement " + id(p, "equipmentId") + ")", due),
            type + ":" + planId + ":" + due));
  }

  private static Optional<NewAlert> stock(DomainEvent event) {
    Map<String, Object> p = event.payload();
    String level = text(p, "level");
    AlertType type;
    AlertLevel color;
    switch (level) {
      case "FAIBLE" -> {
        type = AlertType.STOCK_FAIBLE;
        color = AlertLevel.ORANGE;
      }
      case "CRITIQUE" -> {
        type = AlertType.STOCK_CRITIQUE;
        color = AlertLevel.ROUGE;
      }
      default -> {
        return Optional.empty();
      }
    }
    long productId = id(p, "productId");
    return Optional.of(
        new NewAlert(
            type,
            color,
            null,
            "Product",
            productId,
            "Stock %s : %s — %s (reste %s, minimum %s)."
                .formatted(
                    level.toLowerCase(Locale.ROOT),
                    text(p, "reference"),
                    text(p, "name"),
                    text(p, "currentStock"),
                    text(p, "minimumStock")),
            type + ":" + productId + ":" + event.eventId()));
  }

  private static Optional<NewAlert> lot(Map<String, Object> p, AlertType type, AlertLevel level) {
    long lotId = id(p, "lotId");
    String expires = text(p, "expiresOn");
    return Optional.of(
        new NewAlert(
            type,
            level,
            null,
            "Lot",
            lotId,
            "Lot %s du produit %d : péremption le %s."
                .formatted(text(p, "lotNumber"), id(p, "productId"), expires),
            type + ":" + lotId + ":" + expires));
  }

  private static Optional<NewAlert> breakdown(Map<String, Object> p) {
    AlertLevel level =
        switch (text(p, "criticality")) {
          case "CRITIQUE" -> AlertLevel.ROUGE;
          case "ELEVEE" -> AlertLevel.ORANGE;
          default -> null;
        };
    if (level == null) return Optional.empty();
    long interventionId = id(p, "interventionId");
    return Optional.of(
        new NewAlert(
            AlertType.PANNE,
            level,
            pole(p),
            "Intervention",
            interventionId,
            "Panne %s déclarée : intervention %s (équipement %d)."
                .formatted(
                    level == AlertLevel.ROUGE ? "critique" : "de criticité élevée",
                    text(p, "code"),
                    id(p, "equipmentId")),
            AlertType.PANNE + ":" + interventionId));
  }

  private static Optional<NewAlert> nonConformity(Map<String, Object> p) {
    String gravity = text(p, "gravity");
    AlertLevel level = gravity.equals("MINEURE") ? AlertLevel.ORANGE : AlertLevel.ROUGE;
    long id = id(p, "nonConformityId");
    return Optional.of(
        new NewAlert(
            AlertType.NON_CONFORMITE,
            level,
            pole(p),
            "NonConformity",
            id,
            "Non-conformité %s ouverte : %s (équipement %d)."
                .formatted(gravity.toLowerCase(Locale.ROOT), text(p, "code"), id(p, "equipmentId")),
            AlertType.NON_CONFORMITE + ":" + id));
  }

  private static String pole(Map<String, Object> p) {
    String pole = text(p, "pole");
    if (!pole.matches("[A-Z0-9]{1,10}")) throw NotificationException.invalid("Pôle invalide.");
    return pole;
  }

  private static long id(Map<String, Object> p, String field) {
    Object value = p.get(field);
    try {
      long id = value instanceof Number n ? n.longValue() : Long.parseLong(String.valueOf(value));
      if (id > 0) return id;
    } catch (NumberFormatException error) {
      // reported below
    }
    throw NotificationException.invalid("Champ d’événement invalide : " + field + ".");
  }

  private static String text(Map<String, Object> p, String field) {
    Object value = p.get(field);
    if (value == null)
      throw NotificationException.invalid("Champ d’événement manquant : " + field + ".");
    return clean(String.valueOf(value), 200);
  }

  /** Single line, no control characters (safe for e-mail subjects and logs), bounded length. */
  static String clean(String value, int max) {
    String single = value == null ? "" : value.replaceAll("\\p{Cntrl}", " ").strip();
    if (single.isEmpty()) throw NotificationException.invalid("Texte d’alerte vide.");
    return single.length() <= max ? single : single.substring(0, max);
  }
}
