package com.labsphere.maintenance.application;

import java.util.List;

public record MaintenancePage<T>(List<T> items, long total, int page, int size) {
  public MaintenancePage {
    items = List.copyOf(items);
  }
}
