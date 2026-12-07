package com.labsphere.notification.application;

import java.util.List;

public record NotificationPage<T>(List<T> items, long total, int page, int size) {
  public NotificationPage {
    items = List.copyOf(items);
  }
}
