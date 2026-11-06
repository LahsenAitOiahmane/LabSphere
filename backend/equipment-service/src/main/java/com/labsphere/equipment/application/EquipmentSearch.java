package com.labsphere.equipment.application;

import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentException;
import com.labsphere.equipment.domain.EquipmentStatus;
import java.text.Normalizer;
import java.util.Locale;

public record EquipmentSearch(
    String q,
    String pole,
    String type,
    EquipmentStatus status,
    int page,
    int size,
    boolean archived) {
  public EquipmentSearch {
    q = q == null ? "" : q.strip();
    if (q.length() > 150 || page < 1 || page > 1000000 || size < 1 || size > 100) {
      throw new EquipmentException(
          EquipmentException.Kind.INVALID_INPUT, "Recherche ou pagination invalide.");
    }
    pole = pole == null || pole.isBlank() ? null : EquipmentDetails.code(pole, 10);
    type = type == null || type.isBlank() ? null : EquipmentDetails.code(type, 20);
  }

  public static String normalize(String value) {
    return Normalizer.normalize(value, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .toLowerCase(Locale.ROOT);
  }
}
