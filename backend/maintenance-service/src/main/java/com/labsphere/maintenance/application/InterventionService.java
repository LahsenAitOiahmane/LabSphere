package com.labsphere.maintenance.application;

import com.labsphere.maintenance.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.maintenance.application.Searches.InterventionSearch;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionDeclaration;
import com.labsphere.maintenance.domain.InterventionType;
import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.Resolution;
import com.labsphere.maintenance.domain.Values;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Corrective/preventive intervention workflow (SCRUM-83). */
@Service
public class InterventionService {
  private final MaintenanceStore store;
  private final EquipmentDirectory equipment;
  private final TransactionTemplate transactions;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public InterventionService(
      MaintenanceStore store,
      EquipmentDirectory equipment,
      TransactionTemplate transactions,
      Clock clock) {
    this.store = store;
    this.equipment = equipment;
    this.transactions = transactions;
    this.clock = clock;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MaintenancePage<Intervention> search(InterventionSearch search, MaintenanceActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) MaintenanceActor.deny();
    return store.searchInterventions(search, actor);
  }

  @Transactional(readOnly = true)
  public Intervention get(long id, MaintenanceActor actor) {
    actor.requireRead();
    Intervention item = store.findIntervention(id).orElseThrow(InterventionService::notFound);
    // Out-of-scope records are reported as absent to avoid IDOR enumeration.
    if (!actor.canRead(item.pole())) throw notFound();
    return item;
  }

  /** The equipment lookup is a remote call, so it runs before the database transaction. */
  public Intervention declare(
      InterventionDeclaration declaration, UUID requestKey, MaintenanceActor actor) {
    actor.requireRead();
    declaration.requireFailureNotAfter(clock.instant());
    EquipmentRef target = requireEquipment(equipment, declaration.equipmentId());
    actor.requireDeclare(target.pole());
    return Objects.requireNonNull(
        transactions.execute(
            status -> {
              if (declaration.planId() != null) {
                MaintenancePlan plan =
                    store
                        .findPlan(declaration.planId())
                        .filter(MaintenancePlan::active)
                        .filter(found -> found.equipmentId() == target.id())
                        .orElseThrow(
                            () ->
                                MaintenanceException.invalid(
                                    "Plan absent ou d’un autre équipement."));
                actor.requireManage(plan.pole());
              }
              return store.declare(declaration, target, requestKey, actor.subject());
            }));
  }

  @Transactional
  public Intervention assign(
      long id, String technician, Long providerId, long version, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    actor.requireManage(current.pole());
    if (providerId != null
        && store.findProvider(providerId).filter(found -> found.active()).isEmpty()) {
      throw MaintenanceException.invalid("Prestataire inconnu ou inactif.");
    }
    return store.transition(
        current, current.assign(technician, providerId, version), actor.subject(), null, List.of());
  }

  @Transactional
  public Intervention start(long id, long version, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    requireWorker(current, actor);
    return store.transition(
        current, current.start(version, clock.instant()), actor.subject(), null, List.of());
  }

  @Transactional
  public Intervention resolve(
      long id, Resolution resolution, long version, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    requireWorker(current, actor);
    Intervention resolved = current.resolve(resolution, version, clock.instant());
    return store.transition(current, resolved, actor.subject(), null, resolution.parts());
  }

  @Transactional
  public Intervention validate(long id, long version, String comment, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    actor.requireManage(current.pole());
    if (current.assignedTo(actor.subject())) {
      throw new MaintenanceException(
          MaintenanceException.Kind.FORBIDDEN,
          "La validation doit être faite par une autre personne que le technicien.");
    }
    Intervention validated = current.validate(actor.subject(), version, clock.instant());
    Intervention stored =
        store.transition(
            current, validated, actor.subject(), Values.optional(comment, 2000), List.of());
    if (stored.type() == InterventionType.PREVENTIVE) {
      store
          .findPlan(stored.planId())
          .filter(MaintenancePlan::active)
          .ifPresent(
              plan ->
                  store.updatePlan(
                      plan,
                      plan.details().completedOn(LocalDate.now(clock)),
                      true,
                      actor.subject()));
    }
    return stored;
  }

  @Transactional
  public Intervention reject(long id, long version, String comment, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    actor.requireManage(current.pole());
    String reason = Values.required(comment, 2000);
    return store.transition(current, current.reject(version), actor.subject(), reason, List.of());
  }

  @Transactional
  public Intervention cancel(long id, long version, String comment, MaintenanceActor actor) {
    Intervention current = get(id, actor);
    if (!current.declaredBy().equals(actor.subject())) actor.requireManage(current.pole());
    String reason = Values.required(comment, 2000);
    return store.transition(current, current.cancel(version), actor.subject(), reason, List.of());
  }

  @Transactional(readOnly = true)
  public List<MaintenanceStore.StatusChange> history(long id, MaintenanceActor actor) {
    return store.history(get(id, actor).id());
  }

  @Transactional(readOnly = true)
  public List<MaintenanceStore.RecordedPart> parts(long id, MaintenanceActor actor) {
    return store.parts(get(id, actor).id());
  }

  static EquipmentRef requireEquipment(EquipmentDirectory directory, long equipmentId) {
    EquipmentRef found =
        directory
            .find(equipmentId)
            .orElseThrow(() -> MaintenanceException.invalid("Équipement inconnu ou inaccessible."));
    if (found.archived()) throw MaintenanceException.conflict("L’équipement est archivé.");
    return found;
  }

  /** The assigned technician or a manager of the pole performs the work. */
  private static void requireWorker(Intervention intervention, MaintenanceActor actor) {
    if (!intervention.assignedTo(actor.subject())) actor.requireManage(intervention.pole());
  }

  private static MaintenanceException notFound() {
    return new MaintenanceException(
        MaintenanceException.Kind.NOT_FOUND, "Intervention introuvable.");
  }
}
