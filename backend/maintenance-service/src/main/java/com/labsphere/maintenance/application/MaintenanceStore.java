package com.labsphere.maintenance.application;

import com.labsphere.maintenance.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.maintenance.application.Searches.InterventionSearch;
import com.labsphere.maintenance.application.Searches.PlanSearch;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionDeclaration;
import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.PlanDetails;
import com.labsphere.maintenance.domain.Provider;
import com.labsphere.maintenance.domain.Resolution.PartUsage;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Persistence port. Every mutation writes its audit entry and outbox event atomically. */
public interface MaintenanceStore {
  record StatusChange(
      InterventionStatus from, InterventionStatus to, String by, Instant at, String comment) {}

  record RecordedPart(
      long productId, String reference, BigDecimal quantity, UUID eventId, Instant createdAt) {}

  Optional<Intervention> findIntervention(long id);

  MaintenancePage<Intervention> searchInterventions(
      InterventionSearch search, MaintenanceActor actor);

  Intervention declare(
      InterventionDeclaration declaration, EquipmentRef equipment, UUID requestKey, String actor);

  /** Stores an accepted transition, its status history, parts, audit and outbox rows. */
  Intervention transition(
      Intervention before, Intervention after, String actor, String comment, List<PartUsage> parts);

  List<StatusChange> history(long interventionId);

  List<RecordedPart> parts(long interventionId);

  Optional<MaintenancePlan> findPlan(long id);

  MaintenancePage<MaintenancePlan> searchPlans(
      PlanSearch search, LocalDate dueBy, MaintenanceActor actor);

  MaintenancePlan createPlan(PlanDetails details, EquipmentRef equipment, String actor);

  MaintenancePlan updatePlan(
      MaintenancePlan existing, PlanDetails details, boolean active, String actor);

  List<MaintenancePlan> activePlansDueBy(LocalDate limit, int max);

  /** Returns {@code false} when the same deadline was already recorded (idempotent rerun). */
  boolean recordDeadline(MaintenancePlan plan, MaintenancePlan.Deadline kind, String actor);

  List<Provider> providers(int page, int size);

  Optional<Provider> findProvider(long id);

  Provider createProvider(Provider provider, String actor);
}
