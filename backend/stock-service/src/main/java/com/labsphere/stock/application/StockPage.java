package com.labsphere.stock.application;

import java.util.List;

public record StockPage<T>(List<T> items, long total, int page, int size) {
  public StockPage {
    items = List.copyOf(items);
  }
}
