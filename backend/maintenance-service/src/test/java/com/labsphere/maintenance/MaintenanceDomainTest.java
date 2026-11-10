package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.domain.Criticality;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionDeclaration;
import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.InterventionType;
import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.PlanDetails;
import com.labsphere.maintenance.domain.Provider;
import com.labsphere.maintenance.domain.Resolution;
import com.labsphere.maintenance.domain.Values;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class MaintenanceDomainTest {
  private static final Instant NOW = Instant.parse("2026-11-08T10:00:00Z");

  @Test
  void workflowFollowsTheM3StateMachine() {
    Intervention declared = declared();
    Intervention assigned = declared.assign(" tech-1 ", 9L, 0);
    assertThat(assigned.status()).isEqualTo(InterventionStatus.PRISE_EN_CHARGE);
    assertThat(assigned.technician()).isEqualTo("tech-1");
    assertThat(assigned.providerId()).isEqualTo(9L);
    assertThat(assigned.assignedTo("tech-1")).isTrue();
    assertThat(declared.assignedTo("tech-1")).isFalse();

    Intervention started = assigned.start(0, NOW);
    assertThat(started.status()).isEqualTo(InterventionStatus.EN_COURS);
    assertThat(started.startedAt()).isEqualTo(NOW);

    Resolution resolution =
        new Resolution(
            "Lampe remplacée",
            new BigDecimal("150.50"),
            new BigDecimal("4.25"),
            List.of(new Resolution.PartUsage(7, "LMP-1", new BigDecimal("1.5"))));
    Intervention resolved = started.resolve(resolution, "tech-1", 0, NOW.plusSeconds(60));
    assertThat(resolved.status()).isEqualTo(InterventionStatus.RESOLUE);
    assertThat(resolved.endedAt()).isEqualTo(NOW.plusSeconds(60));
    assertThat(resolved.cost()).isEqualByComparingTo("150.50");
    assertThat(resolved.resolvedBy()).isEqualTo("tech-1");

    Intervention refused = resolved.reject(0);
    assertThat(refused.status()).isEqualTo(InterventionStatus.EN_COURS);
    assertThat(refused.endedAt()).isNull();
    assertThat(refused.actionTaken()).isEqualTo("Lampe remplacée");

    Intervention validated = resolved.validate("manager", 0, NOW.plusSeconds(120));
    assertThat(validated.status()).isEqualTo(InterventionStatus.VALIDEE);
    assertThat(validated.validatedBy()).isEqualTo("manager");
    assertThat(validated.returnedToServiceAt()).isEqualTo(NOW.plusSeconds(120));
    assertThat(validated.status().terminal()).isTrue();
    assertThat(declared.cancel(0).status()).isEqualTo(InterventionStatus.ANNULEE);
  }

  @Test
  void rejectsSkippedStepsRestartsAndStaleVersions() {
    Intervention declared = declared();
    assertTransition(() -> declared.start(0, NOW));
    assertTransition(() -> declared.validate("m", 0, NOW));
    assertTransition(() -> declared.reject(0));
    Intervention resolved =
        declared.assign("t", null, 0).start(0, NOW).resolve(resolution(), "t", 0, NOW);
    // RESOLUE -> EN_COURS exists only as a refused validation, never as a second start.
    assertTransition(() -> resolved.start(0, NOW));
    assertTransition(() -> resolved.cancel(0));
    assertThatThrownBy(() -> declared.assign("t", null, 3))
        .isInstanceOfSatisfying(
            MaintenanceException.class,
            error -> assertThat(error.kind()).isEqualTo(MaintenanceException.Kind.CONFLICT));
    assertThatThrownBy(() -> declared.assign(" ", null, 0))
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(() -> declared.assign("t", 0L, 0)).isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(() -> declared.assign("t", null, 0).start(0, NOW).resolve(null, "t", 0, NOW))
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(() -> InterventionStatus.VALIDEE.requireTransitionTo(null))
        .isInstanceOf(MaintenanceException.class);
  }

  @Test
  void declarationAndResolutionValidateTheirInputs() {
    var corrective =
        new InterventionDeclaration(4, null, InterventionType.CORRECTIVE, null, NOW, " Panne ");
    assertThat(corrective.criticality()).isEqualTo(Criticality.MOYENNE);
    assertThat(corrective.description()).isEqualTo("Panne");
    corrective.requireFailureNotAfter(NOW);
    assertThatThrownBy(() -> corrective.requireFailureNotAfter(NOW.minusSeconds(1)))
        .isInstanceOf(MaintenanceException.class);
    assertInvalid(
        () -> new InterventionDeclaration(4, 1L, InterventionType.CORRECTIVE, null, null, "x"));
    assertInvalid(
        () -> new InterventionDeclaration(4, null, InterventionType.PREVENTIVE, null, null, "x"));
    assertInvalid(
        () -> new InterventionDeclaration(0, null, InterventionType.CORRECTIVE, null, null, "x"));
    assertInvalid(() -> new InterventionDeclaration(4, null, null, null, null, "x"));
    assertInvalid(
        () -> new InterventionDeclaration(4, null, InterventionType.CORRECTIVE, null, null, ""));
    assertInvalid(
        () -> new InterventionDeclaration(4, -2L, InterventionType.PREVENTIVE, null, null, "x"));

    assertInvalid(() -> new Resolution("ok", new BigDecimal("-1"), null, null));
    assertInvalid(() -> new Resolution("ok", new BigDecimal("1.001"), null, null));
    assertInvalid(() -> new Resolution("ok", null, new BigDecimal("1000000"), null));
    assertInvalid(() -> new Resolution("ok", null, null, Collections.nCopies(51, part("1"))));
    assertInvalid(() -> part("0"));
    assertInvalid(() -> part("0.0001"));
    assertInvalid(() -> new Resolution.PartUsage(0, null, BigDecimal.ONE));
    assertInvalid(() -> new Resolution.PartUsage(1, null, null));
    assertThat(new Resolution("ok", null, null, null).parts()).isEmpty();
    assertInvalid(() -> Values.required("x".repeat(11), 10));
    assertInvalid(() -> Values.code("abc", 10));
    assertInvalid(() -> Values.positive(null));
  }

  @Test
  void plansDeriveCyclesAndClassifyDeadlines() {
    LocalDate jan = LocalDate.of(2026, 1, 10);
    PlanDetails derived = new PlanDetails("Vidange", 90, jan, null);
    assertThat(derived.nextDate()).isEqualTo(jan.plusDays(90));
    PlanDetails completed = derived.completedOn(LocalDate.of(2026, 3, 1));
    assertThat(completed.lastDate()).isEqualTo(LocalDate.of(2026, 3, 1));
    assertThat(completed.nextDate()).isEqualTo(LocalDate.of(2026, 5, 30));
    // A completion dated before the last one never moves the cycle backwards.
    assertThat(derived.completedOn(jan.minusDays(5)).lastDate()).isEqualTo(jan);
    assertInvalid(() -> new PlanDetails("x", 0, jan, null));
    assertInvalid(() -> new PlanDetails("x", 3651, jan, null));
    assertInvalid(() -> new PlanDetails("x", 10, null, null));
    assertInvalid(() -> new PlanDetails("x", 10, jan, jan.minusDays(1)));

    LocalDate today = LocalDate.of(2026, 6, 1);
    assertThat(plan(today.minusDays(1), true).deadline(today, 30))
        .isEqualTo(MaintenancePlan.Deadline.OVERDUE);
    assertThat(plan(today, true).deadline(today, 30)).isEqualTo(MaintenancePlan.Deadline.DUE_SOON);
    assertThat(plan(today.plusDays(30), true).deadline(today, 30))
        .isEqualTo(MaintenancePlan.Deadline.DUE_SOON);
    assertThat(plan(today.plusDays(31), true).deadline(today, 30)).isNull();
    assertThat(plan(today.minusDays(1), false).deadline(today, 30)).isNull();
    assertThatThrownBy(() -> plan(today, true).requireChange(4))
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(() -> plan(today, false).requireChange(0))
        .isInstanceOf(MaintenanceException.class);
    plan(today, true).requireChange(0);
  }

  @Test
  void actorsAndProvidersEnforceTheirRules() {
    var manager = new MaintenanceActor("m", Set.of("RESPONSABLE_POLE"), Set.of("CHIM"));
    assertThat(manager.canManage("CHIM")).isTrue();
    assertThat(manager.canManage("BIO")).isFalse();
    assertThat(manager.seesCosts()).isTrue();
    assertThat(new MaintenanceActor("u", Set.of("UTILISATEUR"), Set.of("CHIM")).seesCosts())
        .isFalse();
    assertThatThrownBy(() -> new MaintenanceActor(" ", Set.of(), Set.of()))
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(
            () -> new MaintenanceActor("t", Set.of("TECHNICIEN"), Set.of()).requireRead())
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(() -> manager.requireDeclare("BIO"))
        .isInstanceOf(MaintenanceException.class);
    assertThatThrownBy(
            () ->
                new MaintenanceActor("t", Set.of("TECHNICIEN"), Set.of("C")).requireProviderAdmin())
        .isInstanceOf(MaintenanceException.class);
    new MaintenanceActor("d", Set.of("DIRECTEUR"), Set.of()).requireDeclare("ANY");

    var provider = new Provider(1, " Acme ", null, "ops@acme.ma", "+212 5 22", null, null, true);
    assertThat(provider.name()).isEqualTo("Acme");
    assertInvalid(() -> new Provider(1, "A", null, "not-an-email", null, null, null, true));
    assertInvalid(() -> new Provider(1, "A", null, null, "call me", null, null, true));
  }

  @Test
  void approvalIsIndependentOfWhoeverDidTheWork() {
    Intervention assigned = declared().assign("tech-1", null, 0);
    // A manager resolves on the technician's behalf, then tries to approve their own work.
    Intervention byManager = assigned.start(0, NOW).resolve(resolution(), "manager-1", 0, NOW);
    assertThat(byManager.resolvedBy()).isEqualTo("manager-1");
    assertForbidden(() -> byManager.validate("manager-1", 0, NOW));
    assertForbidden(() -> byManager.validate("tech-1", 0, NOW));
    assertThat(byManager.validate("manager-2", 0, NOW).validatedBy()).isEqualTo("manager-2");
    // After a refusal the resolver is kept until someone resolves again.
    Intervention refused = byManager.reject(0);
    assertThat(refused.resolvedBy()).isEqualTo("manager-1");
    Intervention again = refused.resolve(resolution(), "tech-1", 0, NOW);
    assertThat(again.resolvedBy()).isEqualTo("tech-1");
    assertThat(again.validate("manager-1", 0, NOW).status()).isEqualTo(InterventionStatus.VALIDEE);
    assertInvalid(() -> assigned.start(0, NOW).resolve(resolution(), " ", 0, NOW));
  }

  private static void assertForbidden(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            MaintenanceException.class,
            error -> assertThat(error.kind()).isEqualTo(MaintenanceException.Kind.FORBIDDEN));
  }

  private static Intervention declared() {
    return new Intervention(
        1,
        "INT-2026-0001",
        4,
        "CAC-CHIM-RAMAN-001",
        "CHIM",
        null,
        InterventionType.CORRECTIVE,
        Criticality.ELEVEE,
        InterventionStatus.DECLAREE,
        NOW,
        "Panne",
        "user",
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        0,
        NOW,
        NOW);
  }

  private static MaintenancePlan plan(LocalDate next, boolean active) {
    return new MaintenancePlan(
        1,
        "MAINT-2026-RAMAN-001",
        4,
        "CAC-CHIM-RAMAN-001",
        "CHIM",
        new PlanDetails("Contrôle", 30, null, next),
        active,
        0,
        NOW,
        NOW);
  }

  private static Resolution resolution() {
    return new Resolution("fait", null, null, List.of());
  }

  private static Resolution.PartUsage part(String quantity) {
    return new Resolution.PartUsage(1, "REF", new BigDecimal(quantity));
  }

  private static void assertTransition(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            MaintenanceException.class,
            error ->
                assertThat(error.kind()).isEqualTo(MaintenanceException.Kind.INVALID_TRANSITION));
  }

  private static void assertInvalid(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            MaintenanceException.class,
            error -> assertThat(error.kind()).isEqualTo(MaintenanceException.Kind.INVALID_INPUT));
  }
}
