package com.labsphere.maintenance.domain;

import java.time.Instant;
import java.time.LocalDate;

public record MaintenancePlan(
    long id,
    String code,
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
    OVERDUE
  }

  public void requireChange(long expectedVersion) {
    if (version != expectedVersion)
      throw MaintenanceException.conflict("Le plan a changé. Rechargez sa fiche.");
    if (!active) throw MaintenanceException.conflict("Le plan est désactivé.");
  }

  /** Alert classification for J-30 / overdue processing; {@code null} when nothing is due. */
  public Deadline deadline(LocalDate today, int windowDays) {
    if (!active) return null;
    LocalDate next = details.nextDate();
    if (next.isBefore(today)) return Deadline.OVERDUE;
    if (!next.isAfter(today.plusDays(windowDays))) return Deadline.DUE_SOON;
    return null;
  }
}
