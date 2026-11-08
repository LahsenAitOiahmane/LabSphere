package com.labsphere.calibration.domain;

import java.time.Instant;
import java.util.Set;

/** Quality non-conformity (M6) and its corrective-action workflow. */
public record NonConformity(
    long id,
    String code,
    long equipmentId,
    String equipmentCode,
    String pole,
    Long calibrationId,
    Long interventionId,
    Origin origin,
    Gravity gravity,
    String description,
    String cause,
    String impactAnalysis,
    Status status,
    String openedBy,
    Instant openedAt,
    String closedBy,
    Instant closedAt,
    long version,
    Instant updatedAt) {

  public enum Origin {
    ETALONNAGE,
    VERIFICATION,
    MAINTENANCE,
    AUDIT,
    AUTRE
  }

  public enum Gravity {
    MINEURE,
    MAJEURE,
    CRITIQUE;

    /** Major and critical NCs block the equipment (traffic light ROUGE). */
    public boolean blocking() {
      return this != MINEURE;
    }
  }

  public enum Status {
    OUVERTE,
    EN_ANALYSE,
    ACTIONS_EN_COURS,
    VERIFICATION,
    CLOTUREE;

    Set<Status> next() {
      return switch (this) {
        case OUVERTE -> Set.of(EN_ANALYSE);
        case EN_ANALYSE -> Set.of(ACTIONS_EN_COURS);
        case ACTIONS_EN_COURS -> Set.of(VERIFICATION);
        case VERIFICATION -> Set.of(CLOTUREE, ACTIONS_EN_COURS);
        case CLOTUREE -> Set.of();
      };
    }
  }

  /** New NC as declared; validated before persistence. */
  public record Opening(
      long equipmentId,
      Long calibrationId,
      Long interventionId,
      Origin origin,
      Gravity gravity,
      String description) {
    public Opening {
      if (equipmentId <= 0) throw CalibrationException.invalid("Équipement obligatoire.");
      if (origin == null || gravity == null)
        throw CalibrationException.invalid("Origine et gravité obligatoires.");
      description = Values.required(description, 4000);
      if (calibrationId != null) Values.positive(calibrationId);
      if (interventionId != null) Values.positive(interventionId);
      if ((origin == Origin.ETALONNAGE) != (calibrationId != null))
        throw CalibrationException.invalid(
            "Une NC d’origine ÉTALONNAGE référence un étalonnage, et seulement elle.");
    }
  }

  /** Cause and impact analysis recorded (OUVERTE → EN_ANALYSE). */
  public NonConformity analyse(String rootCause, String impact, long expectedVersion) {
    move(Status.EN_ANALYSE, expectedVersion);
    return with(
        Status.EN_ANALYSE,
        Values.required(rootCause, 4000),
        Values.required(impact, 4000),
        null,
        null);
  }

  /** Actions defined (EN_ANALYSE → ACTIONS_EN_COURS); at least one action must exist. */
  public NonConformity startActions(int actionCount, long expectedVersion) {
    move(Status.ACTIONS_EN_COURS, expectedVersion);
    if (actionCount < 1)
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION, "Définissez au moins une action.");
    return with(Status.ACTIONS_EN_COURS, cause, impactAnalysis, null, null);
  }

  /** All actions done (ACTIONS_EN_COURS → VERIFICATION). */
  public NonConformity requestVerification(int openActions, long expectedVersion) {
    move(Status.VERIFICATION, expectedVersion);
    if (openActions > 0)
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION, "Des actions restent à terminer.");
    return with(Status.VERIFICATION, cause, impactAnalysis, null, null);
  }

  /** Effectiveness verified: closed; otherwise back to ACTIONS_EN_COURS. */
  public NonConformity verify(boolean effective, String by, Instant at, long expectedVersion) {
    Status target = effective ? Status.CLOTUREE : Status.ACTIONS_EN_COURS;
    move(target, expectedVersion);
    return effective
        ? with(Status.CLOTUREE, cause, impactAnalysis, Values.required(by, 255), at)
        : with(Status.ACTIONS_EN_COURS, cause, impactAnalysis, null, null);
  }

  /** Actions may be added while the NC is analysed or being treated. */
  public void requireActionsEditable() {
    if (status != Status.EN_ANALYSE && status != Status.ACTIONS_EN_COURS)
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION,
          "Les actions se définissent pendant l’analyse ou le traitement.");
  }

  public boolean open() {
    return status != Status.CLOTUREE;
  }

  private void move(Status target, long expectedVersion) {
    if (version != expectedVersion)
      throw CalibrationException.conflict("La non-conformité a changé. Rechargez sa fiche.");
    if (!status.next().contains(target))
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION,
          "Transition " + status + " → " + target + " non autorisée.");
  }

  private NonConformity with(
      Status nextStatus, String nextCause, String nextImpact, String closer, Instant closed) {
    return new NonConformity(
        id,
        code,
        equipmentId,
        equipmentCode,
        pole,
        calibrationId,
        interventionId,
        origin,
        gravity,
        description,
        nextCause,
        nextImpact,
        nextStatus,
        openedBy,
        openedAt,
        closer,
        closed,
        version,
        updatedAt);
  }
}
