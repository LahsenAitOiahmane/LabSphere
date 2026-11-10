package com.labsphere.maintenance.application;

import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.Values;

/** Bounded list filters. Pagination is validated before any query runs. */
public final class Searches {
  private Searches() {}

  public record InterventionSearch(
      String pole, Long equipmentId, InterventionStatus status, boolean mine, int page, int size) {
    public InterventionSearch {
      pole = normalizePole(pole);
      requirePaging(page, size);
      if (equipmentId != null) Values.positive(equipmentId);
    }
  }

  public record PlanSearch(
      String pole, Long equipmentId, Integer dueWithinDays, int page, int size) {
    public PlanSearch {
      pole = normalizePole(pole);
      requirePaging(page, size);
      if (equipmentId != null) Values.positive(equipmentId);
      if (dueWithinDays != null && (dueWithinDays < 0 || dueWithinDays > 366))
        throw MaintenanceException.invalid("Fenêtre d’échéance invalide (0 à 366 jours).");
    }
  }

  static void requirePaging(int page, int size) {
    if (page < 1 || page > 1000000 || size < 1 || size > 100)
      throw MaintenanceException.invalid("Pagination invalide.");
  }

  private static String normalizePole(String pole) {
    return pole == null || pole.isBlank() ? null : Values.code(pole, 10);
  }
}
