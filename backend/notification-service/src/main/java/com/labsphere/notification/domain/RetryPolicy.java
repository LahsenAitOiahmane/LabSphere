package com.labsphere.notification.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

/** E-mail retries: 1, 2, 4 and 8 minutes after failures, then the delivery is marked failed. */
public final class RetryPolicy {
  public static final int MAX_ATTEMPTS = 5;

  private RetryPolicy() {}

  /** Next attempt after {@code attempts} failed tries, or empty when giving up. */
  public static Optional<Instant> nextAttempt(int attempts, Instant now) {
    if (attempts < 1) throw new IllegalArgumentException("attempts");
    if (attempts >= MAX_ATTEMPTS) return Optional.empty();
    return Optional.of(now.plus(Duration.ofMinutes(1L << (attempts - 1))));
  }
}
