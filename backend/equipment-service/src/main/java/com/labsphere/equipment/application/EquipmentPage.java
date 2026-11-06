package com.labsphere.equipment.application;

import java.util.List;

public record EquipmentPage<T>(List<T> items, long total, int page, int size) {
  public EquipmentPage {
    items = List.copyOf(items);
  }
}
