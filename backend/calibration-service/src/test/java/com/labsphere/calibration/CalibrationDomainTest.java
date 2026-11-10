package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.calibration.application.CalibrationActor;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.Measure;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.PlanDetails;
import com.labsphere.calibration.domain.Standard;
import com.labsphere.calibration.domain.TrafficLight;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class CalibrationDomainTest {
  private static final Instant NOW = Instant.parse("2026-11-08T10:15:30.123456789Z");
  private static final LocalDate DAY = LocalDate.of(2026, 11, 2);

  @Test
  void deviationIsExactAndRoundedHalfUpAtScaleSix() {
    Measure inside = measure("532.000", "532.300", "0.5");
    assertThat(inside.deviation()).isEqualByComparingTo("0.3");
    assertThat(inside.deviation().scale()).isEqualTo(6);
    assertThat(inside.conforming()).isTrue();
    assertThat(measure("10", "10.5", "0.5").conforming()).isTrue();
    assertThat(measure("10", "10.500001", "0.5").conforming()).isFalse();
    assertThat(measure("-2.5", "-3.25", "1").deviation()).isEqualByComparingTo("0.75");
    assertInvalid(() -> measure("1.0000001", "1", "1"));
    assertInvalid(() -> measure("1", "1", "-0.1"));
    assertInvalid(() -> measure("1000000000000", "1", "1"));
    assertInvalid(() -> new Measure("p", null, BigDecimal.ONE, BigDecimal.ONE, null, null));
    assertInvalid(() -> new Measure("p", BigDecimal.ONE, BigDecimal.ONE, null, null, null));
    assertInvalid(
        () -> new Measure(" ", BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE, null, null));
  }

  @Test
  void workflowSignsTheDecisionAndDetectsTampering() {
    List<Measure> measures =
        List.of(measure("532", "532.3", "0.5"), measure("785", "785.1", "0.5"));
    Calibration saisi = draft().recordMeasures(measures, new BigDecimal("0.1"), 0);
    assertThat(saisi.status()).isEqualTo(CalibrationStatus.SAISI);
    Calibration again = saisi.recordMeasures(measures, null, 0);
    assertThat(again.status()).isEqualTo(CalibrationStatus.SAISI);
    Calibration submitted = saisi.submit(42, 0);
    assertThat(submitted.status()).isEqualTo(CalibrationStatus.EN_VALIDATION);
    assertThat(submitted.certificateDocumentId()).isEqualTo(42L);

    Calibration valid = submitted.decide(Conformity.CONFORME, "quality", NOW, measures, 365, 0);
    assertThat(valid.status()).isEqualTo(CalibrationStatus.VALIDE);
    assertThat(valid.nextDate()).isEqualTo(DAY.plusDays(365));
    assertThat(valid.decidedAt()).isEqualTo(Instant.parse("2026-11-08T10:15:30.123456Z"));
    assertThat(valid.signatureHash()).matches("[0-9a-f]{64}");
    assertThat(valid.signatureMatches(measures)).isTrue();
    // Values read back at the stored scale sign identically.
    assertThat(
            valid.signatureMatches(
                List.of(measure("532.000000", "532.300000", "0.500000"), measures.get(1))))
        .isTrue();
    assertThat(valid.signatureMatches(List.of(measure("532", "532.4", "0.5"), measures.get(1))))
        .isFalse();
    assertThat(saisi.signatureMatches(measures)).isFalse();

    Calibration rejected =
        submitted.decide(Conformity.NON_CONFORME, "quality", NOW, measures, 365, 0);
    assertThat(rejected.status()).isEqualTo(CalibrationStatus.NON_CONFORME);
    assertThat(rejected.nextDate()).isNull();
    assertThat(submitted.decide(Conformity.CONFORME, "q", NOW, measures, null, 0).nextDate())
        .isNull();
  }

  @Test
  void refusesUnsafeDecisionsAndSkippedSteps() {
    List<Measure> out = List.of(measure("10", "11", "0.5"));
    Calibration submitted = draft().recordMeasures(out, null, 0).submit(7, 0);
    assertTransition(() -> submitted.decide(Conformity.CONFORME, "quality", NOW, out, 30, 0));
    assertThatThrownBy(() -> submitted.decide(Conformity.NON_CONFORME, "operator", NOW, out, 30, 0))
        .isInstanceOfSatisfying(
            CalibrationException.class,
            error -> assertThat(error.kind()).isEqualTo(CalibrationException.Kind.FORBIDDEN));
    assertInvalid(() -> submitted.decide(Conformity.NON_EVALUE, "q", NOW, out, 30, 0));
    assertInvalid(() -> submitted.decide(null, "q", NOW, out, 30, 0));
    assertThatThrownBy(() -> submitted.decide(Conformity.NON_CONFORME, "q", NOW, out, 30, 9))
        .isInstanceOfSatisfying(
            CalibrationException.class,
            error -> assertThat(error.kind()).isEqualTo(CalibrationException.Kind.CONFLICT));
    assertTransition(() -> draft().submit(7, 0));
    assertTransition(() -> draft().decide(Conformity.CONFORME, "q", NOW, out, 30, 0));
    assertTransition(() -> submitted.recordMeasures(out, null, 0));
    assertInvalid(() -> draft().recordMeasures(List.of(), null, 0));
    assertInvalid(() -> draft().recordMeasures(null, null, 0));
    assertInvalid(() -> draft().recordMeasures(Collections.nCopies(201, out.get(0)), null, 0));
    assertInvalid(() -> draft().recordMeasures(out, null, 0).submit(0, 0));
    assertThat(CalibrationStatus.BROUILLON.editable()).isTrue();
    assertThat(CalibrationStatus.EN_VALIDATION.editable()).isFalse();
  }

  @Test
  void nonConformityFollowsTheCapaWorkflow() {
    NonConformity open = nc(NonConformity.Gravity.MAJEURE);
    assertTransition(() -> open.startActions(1, 0));
    assertTransition(open::requireActionsEditable);
    NonConformity analysed = open.analyse("Dérive capteur", "Mesures d’octobre", 0);
    assertThat(analysed.status()).isEqualTo(NonConformity.Status.EN_ANALYSE);
    analysed.requireActionsEditable();
    assertTransition(() -> analysed.startActions(0, 0));
    NonConformity treated = analysed.startActions(2, 0);
    assertTransition(() -> treated.requestVerification(1, 0));
    NonConformity checking = treated.requestVerification(0, 0);
    NonConformity reopened = checking.verify(false, "quality", NOW, 0);
    assertThat(reopened.status()).isEqualTo(NonConformity.Status.ACTIONS_EN_COURS);
    assertThat(reopened.closedAt()).isNull();
    NonConformity closed = checking.verify(true, "quality", NOW, 0);
    assertThat(closed.status()).isEqualTo(NonConformity.Status.CLOTUREE);
    assertThat(closed.closedBy()).isEqualTo("quality");
    assertThat(closed.open()).isFalse();
    assertInvalid(() -> open.analyse(" ", "x", 0));
    assertThatThrownBy(() -> open.analyse("c", "i", 3)).isInstanceOf(CalibrationException.class);
    assertInvalid(
        () ->
            new NonConformity.Opening(
                1,
                null,
                null,
                NonConformity.Origin.ETALONNAGE,
                NonConformity.Gravity.MINEURE,
                "x"));
    assertInvalid(
        () ->
            new NonConformity.Opening(
                1, 5L, null, NonConformity.Origin.AUDIT, NonConformity.Gravity.MINEURE, "x"));
    assertInvalid(
        () -> new NonConformity.Opening(0, null, null, NonConformity.Origin.AUDIT, null, "x"));
    var action =
        new CorrectiveAction(
            1, 1, CorrectiveAction.Type.CORRECTIVE, "Réajuster", "tech", null, false, null, null);
    action.requireOpen();
    assertThatThrownBy(
            () ->
                new CorrectiveAction(
                        1, 1, CorrectiveAction.Type.CORRECTIVE, "x", "t", null, true, "t", NOW)
                    .requireOpen())
        .isInstanceOf(CalibrationException.class);
    assertInvalid(() -> new CorrectiveAction(1, 1, null, "x", "t", null, false, null, null));
  }

  @Test
  void trafficLightAppliesTheUnifiedRule() {
    LocalDate today = LocalDate.of(2026, 6, 1);
    var green =
        TrafficLight.evaluate(today, 30, List.of(plan(today.plusDays(90))), null, List.of());
    assertThat(green.light()).isEqualTo(TrafficLight.Light.VERT);
    assertThat(green.reasons()).isEmpty();
    var soon =
        TrafficLight.evaluate(
            today,
            30,
            List.of(plan(today.plusDays(30)), plan(today.plusDays(5))),
            Conformity.CONFORME,
            List.of(nc(NonConformity.Gravity.MINEURE)));
    assertThat(soon.light()).isEqualTo(TrafficLight.Light.ORANGE);
    assertThat(soon.reasons())
        .containsExactly(
            TrafficLight.Reason.CALIBRATION_DUE_SOON, TrafficLight.Reason.OPEN_NON_CONFORMITY);
    var red =
        TrafficLight.evaluate(
            today,
            30,
            List.of(plan(today.minusDays(1)), plan(today.plusDays(3))),
            Conformity.NON_CONFORME,
            List.of(nc(NonConformity.Gravity.CRITIQUE)));
    assertThat(red.light()).isEqualTo(TrafficLight.Light.ROUGE);
    assertThat(red.reasons())
        .containsExactly(
            TrafficLight.Reason.CALIBRATION_EXPIRED,
            TrafficLight.Reason.LAST_CALIBRATION_NON_CONFORME,
            TrafficLight.Reason.BLOCKING_NON_CONFORMITY,
            TrafficLight.Reason.CALIBRATION_DUE_SOON);
    NonConformity closed =
        nc(NonConformity.Gravity.CRITIQUE)
            .analyse("c", "i", 0)
            .startActions(1, 0)
            .requestVerification(0, 0)
            .verify(true, "q", NOW, 0);
    assertThat(TrafficLight.evaluate(today, 30, List.of(), null, List.of(closed)).light())
        .isEqualTo(TrafficLight.Light.VERT);
    CalibrationPlan inactive =
        new CalibrationPlan(1, 4, "C", "CHIM", details(today.minusDays(9)), false, 0, NOW, NOW);
    assertThat(inactive.deadline(today, 30)).isNull();
    assertThatThrownBy(() -> inactive.requireChange(0)).isInstanceOf(CalibrationException.class);
    assertThatThrownBy(() -> plan(today).requireChange(2)).isInstanceOf(CalibrationException.class);
    plan(today).requireChange(0);
  }

  @Test
  void plansStandardsAndActorsValidateInputs() {
    assertThat(details(DAY).rescheduledTo(DAY.plusDays(9)).nextDueDate())
        .isEqualTo(DAY.plusDays(9));
    assertInvalid(() -> new PlanDetails("raman", "p", null, BigDecimal.ONE, null, 30, DAY));
    assertInvalid(() -> new PlanDetails("RAMAN", "p", null, null, null, 30, DAY));
    assertInvalid(() -> new PlanDetails("RAMAN", "p", null, BigDecimal.ONE, null, 0, DAY));
    assertInvalid(() -> new PlanDetails("RAMAN", "p", null, BigDecimal.ONE, null, 30, null));
    assertInvalid(() -> new PlanDetails("RAMAN", "p", -1L, BigDecimal.ONE, null, 30, DAY));

    Standard standard = new Standard(1, "STD-1", "Masse", null, null, null, DAY, true);
    standard.requireUsableOn(DAY);
    assertInvalid(() -> standard.requireUsableOn(DAY.plusDays(1)));
    assertInvalid(
        () -> new Standard(1, "S", "M", null, null, null, DAY, false).requireUsableOn(DAY));
    assertInvalid(() -> new Standard(1, "S", "M", null, null, null, null, true));

    var quality = new CalibrationActor("q", Set.of("QUALITE"), Set.of());
    assertThat(quality.canPlan("ANY")).isTrue();
    quality.requireQuality();
    quality.requireStandardsAdmin();
    var technician = new CalibrationActor("t", Set.of("TECHNICIEN"), Set.of("CHIM"));
    assertThat(technician.canOperate("CHIM")).isTrue();
    assertThat(technician.canOperate("BIO")).isFalse();
    assertThat(technician.canPlan("CHIM")).isFalse();
    assertThatThrownBy(technician::requireQuality).isInstanceOf(CalibrationException.class);
    assertThatThrownBy(technician::requireStandardsAdmin).isInstanceOf(CalibrationException.class);
    assertThatThrownBy(() -> technician.requirePlan("CHIM"))
        .isInstanceOf(CalibrationException.class);
    assertThatThrownBy(
            () -> new CalibrationActor("t", Set.of("TECHNICIEN"), Set.of()).requireRead())
        .isInstanceOf(CalibrationException.class);
    assertThatThrownBy(() -> new CalibrationActor("", Set.of(), Set.of()))
        .isInstanceOf(CalibrationException.class);
  }

  private static Calibration draft() {
    return new Calibration(
        1,
        "CAL-2026-RAMAN-001",
        4,
        "CAC-CHIM-RAMAN-001",
        "CHIM",
        3L,
        2L,
        "RAMAN",
        DAY,
        "operator",
        CalibrationStatus.BROUILLON,
        Conformity.NON_EVALUE,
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

  private static NonConformity nc(NonConformity.Gravity gravity) {
    return new NonConformity(
        1,
        "NC-2026-001",
        4,
        "C",
        "CHIM",
        null,
        null,
        NonConformity.Origin.AUDIT,
        gravity,
        "Écart",
        null,
        null,
        NonConformity.Status.OUVERTE,
        "quality",
        NOW,
        null,
        null,
        0,
        NOW);
  }

  private static PlanDetails details(LocalDate due) {
    return new PlanDetails("RAMAN", "Longueur d’onde", null, new BigDecimal("0.5"), "nm", 365, due);
  }

  private static CalibrationPlan plan(LocalDate due) {
    return new CalibrationPlan(1, 4, "C", "CHIM", details(due), true, 0, NOW, NOW);
  }

  private static Measure measure(String reference, String measured, String tolerance) {
    return new Measure(
        "p",
        new BigDecimal(reference),
        new BigDecimal(measured),
        new BigDecimal(tolerance),
        "nm",
        null);
  }

  private static void assertTransition(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            CalibrationException.class,
            error ->
                assertThat(error.kind()).isEqualTo(CalibrationException.Kind.INVALID_TRANSITION));
  }

  private static void assertInvalid(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            CalibrationException.class,
            error -> assertThat(error.kind()).isEqualTo(CalibrationException.Kind.INVALID_INPUT));
  }
}
