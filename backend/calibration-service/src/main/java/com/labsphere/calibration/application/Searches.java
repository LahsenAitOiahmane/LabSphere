package com.labsphere.calibration.application;

import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.Values;

/** Bounded list filters. Pagination is validated before any query runs. */
public final class Searches {
  private Searches() {}

  public record CalibrationSearch(
      String pole, Long equipmentId, CalibrationStatus status, int page, int size) {
    public CalibrationSearch {
      pole = normalizePole(pole);
      paging(page, size);
      if (equipmentId != null) Values.positive(equipmentId);
    }
  }

  public record PlanSearch(
      String pole, Long equipmentId, Integer dueWithinDays, int page, int size) {
    public PlanSearch {
      pole = normalizePole(pole);
      paging(page, size);
      if (equipmentId != null) Values.positive(equipmentId);
      if (dueWithinDays != null && (dueWithinDays < 0 || dueWithinDays > 366))
        throw CalibrationException.invalid("Fenêtre d’échéance invalide (0 à 366 jours).");
    }
  }

  public record NonConformitySearch(
      String pole, Long equipmentId, NonConformity.Status status, int page, int size) {
    public NonConformitySearch {
      pole = normalizePole(pole);
      paging(page, size);
      if (equipmentId != null) Values.positive(equipmentId);
    }
  }

  static void paging(int page, int size) {
    if (page < 1 || page > 1000000 || size < 1 || size > 100)
      throw CalibrationException.invalid("Pagination invalide.");
  }

  private static String normalizePole(String pole) {
    return pole == null || pole.isBlank() ? null : Values.code(pole, 10);
  }
}
