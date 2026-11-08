package com.labsphere.calibration.application;

import com.labsphere.calibration.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.calibration.application.Searches.CalibrationSearch;
import com.labsphere.calibration.application.Searches.NonConformitySearch;
import com.labsphere.calibration.application.Searches.PlanSearch;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.Measure;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.PlanDetails;
import com.labsphere.calibration.domain.Standard;
import com.labsphere.calibration.domain.TrafficLight;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Persistence port. Every mutation writes its audit entry and outbox event atomically. */
public interface CalibrationStore {
  record Draft(
      Long planId,
      Long standardId,
      String calibrationType,
      LocalDate calibrationDate,
      String remarks) {}

  record EquipmentStatus(
      long equipmentId, String pole, TrafficLight.Light light, List<String> reasons, Instant at) {
    public EquipmentStatus {
      reasons = List.copyOf(reasons);
    }
  }

  record Scope(long equipmentId, String pole) {}

  // standards
  List<Standard> standards(int page, int size);

  Optional<Standard> findStandard(long id);

  Standard createStandard(Standard standard, String actor);

  // plans
  Optional<CalibrationPlan> findPlan(long id);

  CalibrationPage<CalibrationPlan> searchPlans(
      PlanSearch search, LocalDate dueBy, CalibrationActor actor);

  CalibrationPlan createPlan(PlanDetails details, EquipmentRef equipment, String actor);

  CalibrationPlan updatePlan(
      CalibrationPlan existing, PlanDetails details, boolean active, String actor);

  List<CalibrationPlan> activePlansDueBy(LocalDate limit, int max);

  List<CalibrationPlan> activePlansFor(long equipmentId);

  boolean recordDeadline(CalibrationPlan plan, CalibrationPlan.Deadline kind, String actor);

  // calibrations
  Optional<Calibration> findCalibration(long id);

  CalibrationPage<Calibration> searchCalibrations(CalibrationSearch search, CalibrationActor actor);

  Calibration createCalibration(Draft draft, EquipmentRef equipment, String actor);

  List<Measure> measures(long calibrationId);

  Calibration saveMeasures(
      Calibration before, Calibration after, List<Measure> measures, String actor);

  Calibration transition(Calibration before, Calibration after, String actor);

  /** Conformity of the most recent decided calibration of the equipment, if any. */
  Optional<Conformity> lastDecision(long equipmentId);

  // non-conformities
  Optional<NonConformity> findNonConformity(long id);

  CalibrationPage<NonConformity> searchNonConformities(
      NonConformitySearch search, CalibrationActor actor);

  NonConformity openNonConformity(
      NonConformity.Opening opening, String equipmentCode, String pole, String actor);

  NonConformity transition(NonConformity before, NonConformity after, String actor);

  List<NonConformity> openNonConformitiesFor(long equipmentId);

  List<CorrectiveAction> actions(long nonConformityId);

  Optional<CorrectiveAction> findAction(long id);

  CorrectiveAction addAction(CorrectiveAction action, String actor);

  CorrectiveAction completeAction(CorrectiveAction action, String actor, Instant at);

  // traffic light
  Optional<EquipmentStatus> findStatus(long equipmentId);

  /** Stores the computed light; returns {@code true} and emits an event when it changed. */
  boolean saveStatus(Scope scope, TrafficLight.Result result, String actor);

  /** Every equipment with an active plan, an open NC or a stored status. */
  List<Scope> evaluatedEquipments();
}
