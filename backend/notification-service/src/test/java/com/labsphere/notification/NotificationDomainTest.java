package com.labsphere.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.notification.application.NotificationActor;
import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertRules;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.AlertType;
import com.labsphere.notification.domain.DomainEvent;
import com.labsphere.notification.domain.NewAlert;
import com.labsphere.notification.domain.NotificationException;
import com.labsphere.notification.domain.RetryPolicy;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class NotificationDomainTest {
  private static final UUID EVENT = UUID.fromString("11111111-1111-1111-1111-111111111111");

  @Test
  void deadlinesBreakdownsNonConformitiesAndStockRaiseTheRightAlert() {
    NewAlert overdue =
        alert(
                "MaintenancePlan.OVERDUE.v1",
                Map.of(
                    "planId",
                    7,
                    "code",
                    "MAINT-2026-RAMAN-001",
                    "equipmentId",
                    12,
                    "pole",
                    "CHIM",
                    "nextDate",
                    "2026-11-01"))
            .orElseThrow();
    assertThat(overdue.type()).isEqualTo(AlertType.MAINTENANCE_DEPASSEE);
    assertThat(overdue.level()).isEqualTo(AlertLevel.ROUGE);
    assertThat(overdue.pole()).isEqualTo("CHIM");
    assertThat(overdue.deduplicationKey()).isEqualTo("MAINTENANCE_DEPASSEE:7:2026-11-01");
    assertThat(overdue.message())
        .isEqualTo(
            "Maintenance préventive MAINT-2026-RAMAN-001 (équipement 12) en retard"
                + " (échéance du 2026-11-01).");
    assertThat(
            alert(
                    "CalibrationPlan.DUE_SOON.v1",
                    Map.of(
                        "planId",
                        3,
                        "calibrationType",
                        "INTERNE",
                        "equipmentId",
                        4,
                        "pole",
                        "BIO",
                        "nextDueDate",
                        "2026-12-01"))
                .orElseThrow()
                .level())
        .isEqualTo(AlertLevel.ORANGE);
    NewAlert stock =
        alert(
                "StockSousSeuil.v1",
                Map.of(
                    "productId",
                    9,
                    "reference",
                    "LMP-D2",
                    "name",
                    "Lampe",
                    "level",
                    "CRITIQUE",
                    "currentStock",
                    0,
                    "minimumStock",
                    2))
            .orElseThrow();
    assertThat(stock.type()).isEqualTo(AlertType.STOCK_CRITIQUE);
    assertThat(stock.pole()).as("laboratory-wide").isNull();
    assertThat(
            alert(
                    "LotPeremption.EXPIRED.v1",
                    Map.of(
                        "lotId", 5, "productId", 9, "lotNumber", "L1", "expiresOn", "2026-11-09"))
                .orElseThrow()
                .deduplicationKey())
        .isEqualTo("PEREMPTION_DEPASSEE:5:2026-11-09");
    assertThat(breakdown("CRITIQUE").orElseThrow().level()).isEqualTo(AlertLevel.ROUGE);
    assertThat(breakdown("ELEVEE").orElseThrow().level()).isEqualTo(AlertLevel.ORANGE);
    assertThat(breakdown("FAIBLE")).isEmpty();
    assertThat(
            alert(
                    "NonConformite.OUVERTE.v1",
                    Map.of(
                        "nonConformityId",
                        2,
                        "code",
                        "NC-1",
                        "equipmentId",
                        4,
                        "pole",
                        "CHIM",
                        "gravity",
                        "MINEURE"))
                .orElseThrow()
                .level())
        .isEqualTo(AlertLevel.ORANGE);
    assertThat(alert("DocumentAjoute.v1", Map.of("documentId", 1))).isEmpty();
  }

  @Test
  void malformedEventsAreRefusedAndTextIsSafeForEmail() {
    assertInvalid(
        () ->
            alert(
                "MaintenancePlan.OVERDUE.v1",
                Map.of(
                    "planId",
                    7,
                    "code",
                    "C",
                    "equipmentId",
                    12,
                    "pole",
                    "chim; drop",
                    "nextDate",
                    "d")));
    assertInvalid(() -> alert("StockSousSeuil.v1", Map.of("productId", 9, "level", "FAIBLE")));
    assertInvalid(() -> new DomainEvent(UUID.randomUUID(), "x; drop", Map.of()));
    assertInvalid(() -> new DomainEvent(null, "StockSousSeuil.v1", Map.of()));
    NewAlert injected =
        alert(
                "Intervention.DECLAREE.v1",
                Map.of(
                    "interventionId",
                    8,
                    "code",
                    "INT-1\r\nBcc: evil@example.com",
                    "equipmentId",
                    4,
                    "pole",
                    "CHIM",
                    "criticality",
                    "CRITIQUE"))
            .orElseThrow();
    assertThat(injected.message()).doesNotContain("\n", "\r");
  }

  @Test
  void breakdownMessagesUseProperFrenchWords() {
    assertThat(breakdown("ELEVEE").orElseThrow().message())
        .isEqualTo("Panne de criticité élevée déclarée : intervention INT-1 (équipement 4).");
    assertThat(breakdown("CRITIQUE").orElseThrow().message())
        .isEqualTo("Panne critique déclarée : intervention INT-1 (équipement 4).");
  }

  @Test
  void retriesBackOffThenGiveUp() {
    Instant now = Instant.parse("2026-11-10T10:00:00Z");
    assertThat(RetryPolicy.nextAttempt(1, now)).contains(now.plusSeconds(60));
    assertThat(RetryPolicy.nextAttempt(4, now)).contains(now.plusSeconds(480));
    assertThat(RetryPolicy.nextAttempt(RetryPolicy.MAX_ATTEMPTS, now)).isEmpty();
    assertThatThrownBy(() -> RetryPolicy.nextAttempt(0, now))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void scopeDecidesWhoSeesAndAcknowledges() {
    Alert chim = alertIn("CHIM");
    Alert shared = alertIn(null);
    var technician = actor("TECHNICIEN", "CHIM");
    var manager = actor("RESPONSABLE_POLE", "CHIM");
    var otherManager = actor("RESPONSABLE_POLE", "BIO");
    var quality = actor("QUALITE");
    assertThat(technician.canSee(chim)).isTrue();
    assertThat(otherManager.canSee(chim)).isFalse();
    assertThat(otherManager.canSee(shared)).isTrue();
    assertThat(quality.canSee(chim)).isTrue();
    manager.requireAcknowledge(chim);
    otherManager.requireAcknowledge(shared);
    quality.requireAcknowledge(chim);
    assertForbidden(() -> technician.requireAcknowledge(chim));
    assertForbidden(() -> otherManager.requireAcknowledge(chim));
    assertForbidden(() -> actor("UTILISATEUR", "CHIM").requireSubscribe());
    assertForbidden(() -> actor("UNKNOWN", "CHIM").requireRead());
    assertThatThrownBy(() -> chim.requireAcknowledgeable(3))
        .isInstanceOf(NotificationException.class);
  }

  private static Optional<NewAlert> breakdown(String criticality) {
    return alert(
        "Intervention.DECLAREE.v1",
        Map.of(
            "interventionId",
            8,
            "code",
            "INT-1",
            "equipmentId",
            4,
            "pole",
            "CHIM",
            "criticality",
            criticality));
  }

  private static Optional<NewAlert> alert(String type, Map<String, Object> payload) {
    return AlertRules.alertFor(new DomainEvent(EVENT, type, payload));
  }

  private static Alert alertIn(String pole) {
    return new Alert(
        1,
        AlertType.PANNE,
        AlertLevel.ROUGE,
        pole,
        "Intervention",
        1,
        "m",
        AlertStatus.OUVERTE,
        null,
        null,
        0,
        Instant.EPOCH);
  }

  private static NotificationActor actor(String role, String... poles) {
    return new NotificationActor("s", Set.of(role), Set.of(poles), null, false);
  }

  private static void assertInvalid(Runnable action) {
    assertKind(NotificationException.Kind.INVALID_INPUT, action);
  }

  private static void assertForbidden(Runnable action) {
    assertKind(NotificationException.Kind.FORBIDDEN, action);
  }

  private static void assertKind(NotificationException.Kind kind, Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            NotificationException.class, error -> assertThat(error.kind()).isEqualTo(kind));
  }
}
