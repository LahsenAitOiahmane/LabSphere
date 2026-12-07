package com.labsphere.document.domain;

import java.time.Instant;

public record DocumentEntry(
    long id,
    String name,
    String category,
    String pole,
    Long equipmentId,
    boolean archived,
    int version,
    long revision,
    String contentType,
    long size,
    String sha256,
    String createdBy,
    Instant createdAt,
    Instant updatedAt) {}
