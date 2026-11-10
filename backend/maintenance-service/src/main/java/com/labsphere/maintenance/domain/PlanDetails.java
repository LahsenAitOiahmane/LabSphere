package com.labsphere.maintenance.domain;

import java.time.LocalDate;

/** Editable part of a preventive plan. The next date is derived when only the last is given. */
public record PlanDetails(String label, int frequencyDays, LocalDate lastDate, LocalDate nextDate) {
  public PlanDetails {
    label = Values.required(label, 200);
    if (frequencyDays < 1 || frequencyDays > 3650)
      throw MaintenanceException.invalid("La fréquence doit être comprise entre 1 et 3650 jours.");
    if (nextDate == null) {
      if (lastDate == null)
        throw MaintenanceException.invalid("Indiquez la dernière ou la prochaine échéance.");
      nextDate = lastDate.plusDays(frequencyDays);
    }
    if (lastDate != null && nextDate.isBefore(lastDate))
      throw MaintenanceException.invalid(
          "La prochaine échéance ne peut pas précéder la dernière réalisation.");
  }

  /** Preventive work validated on {@code doneOn}: the cycle restarts from that date. */
  public PlanDetails completedOn(LocalDate doneOn) {
    LocalDate done = lastDate != null && doneOn.isBefore(lastDate) ? lastDate : doneOn;
    return new PlanDetails(label, frequencyDays, done, done.plusDays(frequencyDays));
  }
}
