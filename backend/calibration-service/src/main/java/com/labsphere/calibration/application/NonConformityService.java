package com.labsphere.calibration.application;

import com.labsphere.calibration.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.calibration.application.Searches.NonConformitySearch;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.NonConformity;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Non-conformity and CAPA workflow (M6). Quality drives every step after opening. */
@Service
public class NonConformityService {
  private final CalibrationStore store;
  private final EquipmentDirectory equipment;
  private final TransactionTemplate transactions;
  private final StatusService status;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public NonConformityService(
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
  public CalibrationPage<NonConformity> search(NonConformitySearch search, CalibrationActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) CalibrationActor.deny();
    return store.searchNonConformities(search, actor);
  }

  @Transactional(readOnly = true)
  public NonConformity get(long id, CalibrationActor actor) {
    actor.requireRead();
    NonConformity nc = store.findNonConformity(id).orElseThrow(NonConformityService::notFound);
    if (!actor.canRead(nc.pole())) throw notFound();
    return nc;
  }

  /** Manual opening (audit, maintenance, verification…) by quality or the pole manager. */
  public NonConformity open(NonConformity.Opening opening, CalibrationActor actor) {
    actor.requireRead();
    EquipmentRef target = PlanService.requireEquipment(equipment, opening.equipmentId());
    actor.requirePlan(target.pole());
    return Objects.requireNonNull(
        transactions.execute(
            tx -> {
              if (opening.calibrationId() != null) {
                store
                    .findCalibration(opening.calibrationId())
                    .map(Calibration::equipmentId)
                    .filter(id -> id == target.id())
                    .orElseThrow(
                        () -> CalibrationException.invalid("Étalonnage d’un autre équipement."));
              }
              NonConformity nc =
                  store.openNonConformity(opening, target.code(), target.pole(), actor.subject());
              status.recompute(target.id(), target.pole(), actor.subject());
              return nc;
            }));
  }

  @Transactional
  public NonConformity analyse(
      long id, String cause, String impact, long version, CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    actor.requireQuality();
    return store.transition(nc, nc.analyse(cause, impact, version), actor.subject());
  }

  @Transactional
  public CorrectiveAction addAction(
      long id,
      CorrectiveAction.Type type,
      String description,
      String responsible,
      LocalDate dueDate,
      CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    actor.requireQuality();
    nc.requireActionsEditable();
    return store.addAction(
        new CorrectiveAction(
            0, nc.id(), type, description, responsible, dueDate, false, null, null),
        actor.subject());
  }

  @Transactional
  public NonConformity startActions(long id, long version, CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    actor.requireQuality();
    return store.transition(
        nc, nc.startActions(store.actions(id).size(), version), actor.subject());
  }

  /** The action's responsible person, or Quality, marks it done. */
  @Transactional
  public CorrectiveAction completeAction(long id, long actionId, CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    CorrectiveAction action =
        store
            .findAction(actionId)
            .filter(found -> found.nonConformityId() == nc.id())
            .orElseThrow(
                () ->
                    new CalibrationException(
                        CalibrationException.Kind.NOT_FOUND, "Action introuvable."));
    if (!action.responsible().equals(actor.subject())) actor.requireQuality();
    nc.requireActionsEditable();
    action.requireOpen();
    return store.completeAction(action, actor.subject(), clock.instant());
  }

  @Transactional
  public NonConformity requestVerification(long id, long version, CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    actor.requireQuality();
    int open = (int) store.actions(id).stream().filter(action -> !action.done()).count();
    return store.transition(nc, nc.requestVerification(open, version), actor.subject());
  }

  /** Effectiveness check: closes the NC, or sends it back to treatment. */
  @Transactional
  public NonConformity verify(long id, boolean effective, long version, CalibrationActor actor) {
    NonConformity nc = get(id, actor);
    actor.requireQuality();
    NonConformity stored =
        store.transition(
            nc, nc.verify(effective, actor.subject(), clock.instant(), version), actor.subject());
    status.recompute(stored.equipmentId(), stored.pole(), actor.subject());
    return stored;
  }

  @Transactional(readOnly = true)
  public List<CorrectiveAction> actions(long id, CalibrationActor actor) {
    return store.actions(get(id, actor).id());
  }

  private static CalibrationException notFound() {
    return new CalibrationException(
        CalibrationException.Kind.NOT_FOUND, "Non-conformité introuvable.");
  }
}
