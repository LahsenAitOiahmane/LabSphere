package com.labsphere.calibration.application;

import com.labsphere.calibration.application.CalibrationStore.EquipmentStatus;
import com.labsphere.calibration.application.CalibrationStore.Scope;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.TrafficLight;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Computes and caches the equipment traffic light (SCRUM-87). Never entered by hand. */
@Service
public class StatusService {
  static final String SYSTEM_ACTOR = "system:calibration-status";
  private final CalibrationStore store;
  private final Clock clock;
  private final int windowDays;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public StatusService(
      CalibrationStore store,
      Clock clock,
      @Value("${labsphere.calibration.deadline-window-days:30}") int windowDays) {
    this.store = store;
    this.clock = clock;
    this.windowDays = windowDays;
  }

  @Transactional(readOnly = true)
  public EquipmentStatus get(long equipmentId, CalibrationActor actor) {
    actor.requireRead();
    EquipmentStatus status =
        store
            .findStatus(equipmentId)
            .orElseThrow(
                () ->
                    new CalibrationException(
                        CalibrationException.Kind.NOT_FOUND,
                        "Aucun statut calculé pour cet équipement."));
    if (!actor.canRead(status.pole()))
      throw new CalibrationException(
          CalibrationException.Kind.NOT_FOUND, "Aucun statut calculé pour cet équipement.");
    return status;
  }

  /** Re-evaluates one equipment inside the caller's transaction. */
  @Transactional
  public TrafficLight.Result recompute(long equipmentId, String pole, String actor) {
    Conformity last = store.lastDecision(equipmentId).orElse(null);
    TrafficLight.Result result =
        TrafficLight.evaluate(
            LocalDate.now(clock),
            windowDays,
            store.activePlansFor(equipmentId),
            last,
            store.openNonConformitiesFor(equipmentId));
    store.saveStatus(new Scope(equipmentId, pole), result, actor);
    return result;
  }

  /** Daily refresh: deadlines move with time even when nothing else changes. */
  @Transactional
  public int recomputeAll() {
    int count = 0;
    for (Scope scope : store.evaluatedEquipments()) {
      recompute(scope.equipmentId(), scope.pole(), SYSTEM_ACTOR);
      count++;
    }
    return count;
  }

  public int windowDays() {
    return windowDays;
  }
}
