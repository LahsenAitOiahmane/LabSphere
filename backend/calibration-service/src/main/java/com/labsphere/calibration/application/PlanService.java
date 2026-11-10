package com.labsphere.calibration.application;

import com.labsphere.calibration.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.calibration.application.Searches.PlanSearch;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.PlanDetails;
import com.labsphere.calibration.domain.Standard;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Calibration plans and J-30 / expired processing (SCRUM-85). */
@Service
public class PlanService {
  static final String SYSTEM_ACTOR = "system:calibration-deadlines";
  private static final int SCAN_BATCH = 500;
  private final CalibrationStore store;
  private final EquipmentDirectory equipment;
  private final TransactionTemplate transactions;
  private final StatusService status;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public PlanService(
      CalibrationStore store,
      EquipmentDirectory equipment,
      TransactionTemplate transactions,
      StatusService status,
      Clock clock) {
    this.store = store;
    this.equipment = equipment;
    this.transactions = transactions;
    this.status = status;
    this.clock = clock;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public CalibrationPage<CalibrationPlan> search(PlanSearch search, CalibrationActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) CalibrationActor.deny();
    LocalDate dueBy =
        search.dueWithinDays() == null
            ? null
            : LocalDate.now(clock).plusDays(search.dueWithinDays());
    return store.searchPlans(search, dueBy, actor);
  }

  @Transactional(readOnly = true)
  public CalibrationPlan get(long id, CalibrationActor actor) {
    actor.requireRead();
    CalibrationPlan plan = store.findPlan(id).orElseThrow(PlanService::notFound);
    if (!actor.canRead(plan.pole())) throw notFound();
    return plan;
  }

  public CalibrationPlan create(long equipmentId, PlanDetails details, CalibrationActor actor) {
    actor.requireRead();
    EquipmentRef target = requireEquipment(equipment, equipmentId);
    actor.requirePlan(target.pole());
    return Objects.requireNonNull(
        transactions.execute(
            tx -> {
              requireActiveStandard(store, details.standardId());
              CalibrationPlan plan = store.createPlan(details, target, actor.subject());
              status.recompute(target.id(), target.pole(), actor.subject());
              return plan;
            }));
  }

  @Transactional
  public CalibrationPlan update(
      long id, PlanDetails details, long version, CalibrationActor actor) {
    CalibrationPlan plan = get(id, actor);
    actor.requirePlan(plan.pole());
    plan.requireChange(version);
    requireActiveStandard(store, details.standardId());
    CalibrationPlan updated = store.updatePlan(plan, details, true, actor.subject());
    status.recompute(plan.equipmentId(), plan.pole(), actor.subject());
    return updated;
  }

  @Transactional
  public void deactivate(long id, long version, CalibrationActor actor) {
    CalibrationPlan plan = get(id, actor);
    actor.requirePlan(plan.pole());
    plan.requireChange(version);
    store.updatePlan(plan, plan.details(), false, actor.subject());
    status.recompute(plan.equipmentId(), plan.pole(), actor.subject());
  }

  /**
   * Records each J-30 / expired deadline once (per plan, due date and kind) and emits its outbox
   * event. Safe to rerun.
   */
  @Transactional
  public int scanDeadlines(LocalDate today) {
    int recorded = 0;
    int window = status.windowDays();
    for (CalibrationPlan plan : store.activePlansDueBy(today.plusDays(window), SCAN_BATCH)) {
      CalibrationPlan.Deadline kind = plan.deadline(today, window);
      if (kind != null && store.recordDeadline(plan, kind, SYSTEM_ACTOR)) recorded++;
    }
    return recorded;
  }

  public LocalDate today() {
    return LocalDate.now(clock);
  }

  static EquipmentRef requireEquipment(EquipmentDirectory directory, long equipmentId) {
    EquipmentRef found =
        directory
            .find(equipmentId)
            .orElseThrow(() -> CalibrationException.invalid("Équipement inconnu ou inaccessible."));
    if (found.archived()) throw CalibrationException.conflict("L’équipement est archivé.");
    return found;
  }

  static Standard requireActiveStandard(CalibrationStore store, Long standardId) {
    if (standardId == null) return null;
    Standard standard =
        store
            .findStandard(standardId)
            .filter(Standard::active)
            .orElseThrow(() -> CalibrationException.invalid("Étalon inconnu ou inactif."));
    return standard;
  }

  private static CalibrationException notFound() {
    return new CalibrationException(CalibrationException.Kind.NOT_FOUND, "Plan introuvable.");
  }
}
