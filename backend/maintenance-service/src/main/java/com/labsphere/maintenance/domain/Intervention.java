package com.labsphere.maintenance.domain;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Intervention aggregate. Every transition checks the optimistic version and the M3 state machine,
 * then returns the next immutable state; persistence only stores what the domain accepted.
 */
public record Intervention(
    long id,
    String code,
    long equipmentId,
    String equipmentCode,
    String pole,
    Long planId,
    InterventionType type,
    Criticality criticality,
    InterventionStatus status,
    Instant failureAt,
    String description,
    String declaredBy,
    String technician,
    String validatedBy,
    Long providerId,
    String actionTaken,
    BigDecimal cost,
    BigDecimal downtimeHours,
    Instant startedAt,
    Instant endedAt,
    Instant returnedToServiceAt,
    long version,
    Instant createdAt,
    Instant updatedAt) {

  public Intervention assign(String assignee, Long provider, long expectedVersion) {
    requireTransition(expectedVersion, InterventionStatus.PRISE_EN_CHARGE);
    String person = Values.required(assignee, 255);
    Long chosenProvider = provider == null ? null : Values.positive(provider);
    return next(
        InterventionStatus.PRISE_EN_CHARGE,
        person,
        validatedBy,
        chosenProvider,
        actionTaken,
        cost,
        downtimeHours,
        startedAt,
        endedAt,
        returnedToServiceAt);
  }

  public Intervention start(long expectedVersion, Instant now) {
    // RESOLUE → EN_COURS is reserved for a refused validation (reject), never a restart.
    requireFrom(
        InterventionStatus.PRISE_EN_CHARGE, "Seule une intervention prise en charge démarre.");
    requireTransition(expectedVersion, InterventionStatus.EN_COURS);
    return next(
        InterventionStatus.EN_COURS,
        technician,
        validatedBy,
        providerId,
        actionTaken,
        cost,
        downtimeHours,
        now,
        null,
        returnedToServiceAt);
  }

  public Intervention resolve(Resolution resolution, long expectedVersion, Instant now) {
    requireTransition(expectedVersion, InterventionStatus.RESOLUE);
    if (resolution == null) throw MaintenanceException.invalid("La résolution est obligatoire.");
    return next(
        InterventionStatus.RESOLUE,
        technician,
        validatedBy,
        providerId,
        resolution.actionTaken(),
        resolution.cost(),
        resolution.downtimeHours(),
        startedAt,
        now,
        returnedToServiceAt);
  }

  public Intervention validate(String validator, long expectedVersion, Instant now) {
    requireTransition(expectedVersion, InterventionStatus.VALIDEE);
    return next(
        InterventionStatus.VALIDEE,
        technician,
        Values.required(validator, 255),
        providerId,
        actionTaken,
        cost,
        downtimeHours,
        startedAt,
        endedAt,
        now);
  }

  /** Validation refused: the work returns to EN_COURS and keeps its previous resolution. */
  public Intervention reject(long expectedVersion) {
    requireFrom(InterventionStatus.RESOLUE, "Seule une intervention résolue peut être renvoyée.");
    requireTransition(expectedVersion, InterventionStatus.EN_COURS);
    return next(
        InterventionStatus.EN_COURS,
        technician,
        validatedBy,
        providerId,
        actionTaken,
        cost,
        downtimeHours,
        startedAt,
        null,
        returnedToServiceAt);
  }

  public Intervention cancel(long expectedVersion) {
    requireTransition(expectedVersion, InterventionStatus.ANNULEE);
    return next(
        InterventionStatus.ANNULEE,
        technician,
        validatedBy,
        providerId,
        actionTaken,
        cost,
        downtimeHours,
        startedAt,
        endedAt,
        returnedToServiceAt);
  }

  public boolean assignedTo(String subject) {
    return technician != null && technician.equals(subject);
  }

  private void requireFrom(InterventionStatus expected, String message) {
    if (status != expected)
      throw new MaintenanceException(MaintenanceException.Kind.INVALID_TRANSITION, message);
  }

  private void requireTransition(long expectedVersion, InterventionStatus target) {
    if (version != expectedVersion)
      throw MaintenanceException.conflict("L’intervention a changé. Rechargez sa fiche.");
    status.requireTransitionTo(target);
  }

  private Intervention next(
      InterventionStatus nextStatus,
      String nextTechnician,
      String nextValidator,
      Long nextProvider,
      String nextAction,
      BigDecimal nextCost,
      BigDecimal nextDowntime,
      Instant nextStart,
      Instant nextEnd,
      Instant nextReturn) {
    return new Intervention(
        id,
        code,
        equipmentId,
        equipmentCode,
        pole,
        planId,
        type,
        criticality,
        nextStatus,
        failureAt,
        description,
        declaredBy,
        nextTechnician,
        nextValidator,
        nextProvider,
        nextAction,
        nextCost,
        nextDowntime,
        nextStart,
        nextEnd,
        nextReturn,
        version,
        createdAt,
        updatedAt);
  }
}
