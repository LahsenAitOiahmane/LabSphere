package com.labsphere.calibration.application;

import java.util.List;

public record CalibrationPage<T>(List<T> items, long total, int page, int size) {
  public CalibrationPage {
    items = List.copyOf(items);
  }
}
