package com.labsphere.equipment.adapter.in.web;

import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record EquipmentRequest(
    @NotBlank @Size(max = 150) String name,
    @NotBlank @Size(max = 10) String pole,
    @NotBlank @Size(max = 20) String type,
    @NotNull EquipmentStatus status,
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
    String technicalOwner) {
  EquipmentDetails details() {
    return new EquipmentDetails(
        name,
        pole,
        type,
        status,
        manufacturer,
        model,
        serialNumber,
        acquisitionDate,
        commissionedOn,
        warrantyUntil,
        purchasePrice,
        location,
        supplier,
        scientificOwner,
        technicalOwner);
  }
}
