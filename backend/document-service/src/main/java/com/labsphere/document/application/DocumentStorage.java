package com.labsphere.document.application;

public interface DocumentStorage {
  String put(byte[] bytes);

  byte[] read(String key);

  void discard(String key);
}
