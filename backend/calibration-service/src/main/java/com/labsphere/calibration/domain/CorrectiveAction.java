package com.labsphere.calibration.domain;

import java.time.Instant;
import java.time.LocalDate;

public record CorrectiveAction(
    long id,
    long nonConformityId,
    Type type,
    String description,
    String responsible,
    LocalDate dueDate,
    boolean done,
    String doneBy,
    Instant doneAt) {

  public enum Type {
    CORRECTIVE,
    PREVENTIVE
  }

  public CorrectiveAction {
    if (type == null) throw CalibrationException.invalid("Type d’action obligatoire.");
    description = Values.required(description, 4000);
    responsible = Values.required(responsible, 255);
  }

  public void requireOpen() {
    if (done) throw CalibrationException.conflict("L’action est déjà terminée.");
  }
}
