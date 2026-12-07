package com.labsphere.calibration.domain;

import java.time.Instant;
import java.time.LocalDate;

public record CalibrationPlan(
    long id,
    long equipmentId,
    String equipmentCode,
    String pole,
    PlanDetails details,
    boolean active,
    long version,
    Instant createdAt,
    Instant updatedAt) {

  public enum Deadline {
    DUE_SOON,
    EXPIRED
  }

  public void requireChange(long expectedVersion) {
    if (version != expectedVersion)
      throw CalibrationException.conflict("Le plan a changé. Rechargez sa fiche.");
    if (!active) throw CalibrationException.conflict("Le plan est désactivé.");
  }

  /** J-30 / expired classification; {@code null} when nothing is due. */
  public Deadline deadline(LocalDate today, int windowDays) {
    if (!active) return null;
    LocalDate due = details.nextDueDate();
    if (due.isBefore(today)) return Deadline.EXPIRED;
    if (!due.isAfter(today.plusDays(windowDays))) return Deadline.DUE_SOON;
    return null;
  }
}
