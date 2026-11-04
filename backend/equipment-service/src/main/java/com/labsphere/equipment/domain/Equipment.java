package com.labsphere.equipment.domain;

import java.time.Instant;

public record Equipment(
    long id,
    String code,
    EquipmentDetails details,
    boolean archived,
    long version,
    Instant createdAt,
    Instant updatedAt) {
  public void requireUpdate(EquipmentDetails replacement, long expectedVersion) {
    requireVersion(expectedVersion);
    if (archived)
      throw new EquipmentException(EquipmentException.Kind.CONFLICT, "L’équipement est archivé.");
    if (!details.pole().equals(replacement.pole()) || !details.type().equals(replacement.type())) {
      throw new EquipmentException(
          EquipmentException.Kind.CONFLICT,
          "Le pôle et le type constitutifs du code sont immuables.");
    }
    details.status().requireTransitionTo(replacement.status());
  }

  public void requireArchive(long expectedVersion) {
    requireVersion(expectedVersion);
    if (archived)
      throw new EquipmentException(
          EquipmentException.Kind.CONFLICT, "L’équipement est déjà archivé.");
    if (details.status() != EquipmentStatus.REFORME) {
      throw new EquipmentException(
          EquipmentException.Kind.INVALID_TRANSITION,
          "Seul un équipement réformé peut être archivé.");
    }
  }

  private void requireVersion(long expectedVersion) {
    if (version != expectedVersion)
      throw new EquipmentException(
          EquipmentException.Kind.CONFLICT, "L’équipement a changé. Rechargez sa fiche.");
  }
}
