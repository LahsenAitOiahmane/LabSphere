package com.labsphere.equipment.adapter.in.web;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record EquipmentResponse(
    long id,
    String code,
    String name,
    String pole,
    String type,
    EquipmentStatus state,
    String manufacturer,
    String model,
    String serialNumber,
    LocalDate acquisitionDate,
    LocalDate commissionedOn,
    LocalDate warrantyUntil,
    BigDecimal purchasePrice,
    String location,
    String supplier,
    String scientificOwner,
    String technicalOwner,
    boolean archived,
    long version,
    Instant createdAt,
    Instant updatedAt) {
  static EquipmentResponse from(Equipment equipment, EquipmentActor actor) {
    var d = equipment.details();
    boolean costs = actor.globalRead() || actor.roles().contains("RESPONSABLE_POLE");
    return new EquipmentResponse(
        equipment.id(),
        equipment.code(),
        d.name(),
        d.pole(),
        d.type(),
        d.status(),
        d.manufacturer(),
        d.model(),
        d.serialNumber(),
        d.acquisitionDate(),
        d.commissionedOn(),
        d.warrantyUntil(),
        costs ? d.purchasePrice() : null,
        d.location(),
        d.supplier(),
        d.scientificOwner(),
        d.technicalOwner(),
        equipment.archived(),
        equipment.version(),
        equipment.createdAt(),
        equipment.updatedAt());
  }
}
