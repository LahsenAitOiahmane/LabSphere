package com.labsphere.maintenance.application;

import com.labsphere.maintenance.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.maintenance.application.Searches.PlanSearch;
import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.PlanDetails;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Preventive maintenance plans and J-30 / overdue processing (SCRUM-82). */
@Service
public class PlanService {
  static final String SYSTEM_ACTOR = "system:maintenance-deadlines";
  private static final int SCAN_BATCH = 500;
  private final MaintenanceStore store;
  private final EquipmentDirectory equipment;
  private final TransactionTemplate transactions;
  private final Clock clock;
  private final int windowDays;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public PlanService(
      MaintenanceStore store,
      EquipmentDirectory equipment,
      TransactionTemplate transactions,
      Clock clock,
      @Value("${labsphere.maintenance.deadline-window-days:30}") int windowDays) {
    this.store = store;
    this.equipment = equipment;
    this.transactions = transactions;
    this.clock = clock;
    this.windowDays = windowDays;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MaintenancePage<MaintenancePlan> search(PlanSearch search, MaintenanceActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) MaintenanceActor.deny();
    LocalDate dueBy =
        search.dueWithinDays() == null
            ? null
            : LocalDate.now(clock).plusDays(search.dueWithinDays());
    return store.searchPlans(search, dueBy, actor);
  }

  @Transactional(readOnly = true)
  public MaintenancePlan get(long id, MaintenanceActor actor) {
    actor.requireRead();
    MaintenancePlan plan = store.findPlan(id).orElseThrow(PlanService::notFound);
    if (!actor.canRead(plan.pole())) throw notFound();
    return plan;
  }

  public MaintenancePlan create(long equipmentId, PlanDetails details, MaintenanceActor actor) {
    actor.requireRead();
    EquipmentRef target = InterventionService.requireEquipment(equipment, equipmentId);
    actor.requireManage(target.pole());
    return Objects.requireNonNull(
        transactions.execute(status -> store.createPlan(details, target, actor.subject())));
  }

  @Transactional
  public MaintenancePlan update(
      long id, PlanDetails details, long version, MaintenanceActor actor) {
    MaintenancePlan plan = get(id, actor);
    actor.requireManage(plan.pole());
    plan.requireChange(version);
    return store.updatePlan(plan, details, true, actor.subject());
  }

  @Transactional
  public void deactivate(long id, long version, MaintenanceActor actor) {
    MaintenancePlan plan = get(id, actor);
    actor.requireManage(plan.pole());
    plan.requireChange(version);
    store.updatePlan(plan, plan.details(), false, actor.subject());
  }

  /**
   * Records each J-30 / overdue deadline once (per plan, due date and kind) and emits its outbox
   * event. Safe to rerun: already-recorded deadlines are skipped.
   *
   * @return number of new deadline alerts
   */
  @Transactional
  public int scanDeadlines(LocalDate today) {
    if (windowDays < 0) throw MaintenanceException.invalid("Fenêtre d’échéance invalide.");
    int recorded = 0;
    for (MaintenancePlan plan : store.activePlansDueBy(today.plusDays(windowDays), SCAN_BATCH)) {
      MaintenancePlan.Deadline kind = plan.deadline(today, windowDays);
      if (kind != null && store.recordDeadline(plan, kind, SYSTEM_ACTOR)) recorded++;
    }
    return recorded;
  }

  public LocalDate today() {
    return LocalDate.now(clock);
  }

  private static MaintenanceException notFound() {
    return new MaintenanceException(MaintenanceException.Kind.NOT_FOUND, "Plan introuvable.");
  }
}
