package com.labsphere.stock.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public record Lot(
    long id,
    long productId,
    String lotNumber,
    LocalDate receivedOn,
    LocalDate expiresOn,
    BigDecimal initialQuantity,
    BigDecimal available,
    String location) {

  /** First-expired-first-out: earliest expiry first, undated lots last, then oldest receipt. */
  public static final Comparator<Lot> FEFO =
      Comparator.comparing(Lot::expiresOn, Comparator.nullsLast(Comparator.naturalOrder()))
          .thenComparing(Lot::receivedOn, Comparator.nullsLast(Comparator.naturalOrder()))
          .thenComparingLong(Lot::id);

  public enum Expiry {
    SOON,
    EXPIRED
  }

  /** New receipt, validated before persistence. */
  public record Receipt(
      String lotNumber,
      BigDecimal quantity,
      LocalDate receivedOn,
      LocalDate expiresOn,
      String location) {
    public Receipt {
      lotNumber = Values.required(lotNumber, 60);
      quantity = Quantities.positive(quantity);
      if (receivedOn == null) throw StockException.invalid("Date de réception obligatoire.");
      if (expiresOn != null && expiresOn.isBefore(receivedOn))
        throw StockException.invalid("La péremption ne peut pas précéder la réception.");
      location = Values.optional(location, 120);
    }
  }

  /** Quantity taken from one lot by an allocation. */
  public record Take(Lot lot, BigDecimal quantity) {}

  public boolean expired(LocalDate today) {
    return expiresOn != null && expiresOn.isBefore(today);
  }

  public Expiry expiry(LocalDate today, int windowDays) {
    if (expiresOn == null || available.signum() == 0) return null;
    if (expiresOn.isBefore(today)) return Expiry.EXPIRED;
    return expiresOn.isAfter(today.plusDays(windowDays)) ? null : Expiry.SOON;
  }

  /**
   * FEFO allocation over usable lots. Expired lots are never consumed; if the usable stock is
   * insufficient nothing is taken and the request is refused (422).
   */
  public static List<Take> allocate(List<Lot> lots, BigDecimal quantity, LocalDate today) {
    BigDecimal remaining = Quantities.positive(quantity);
    List<Take> takes = new ArrayList<>();
    for (Lot lot : lots.stream().filter(l -> !l.expired(today)).sorted(FEFO).toList()) {
      if (remaining.signum() == 0) break;
      if (lot.available().signum() == 0) continue;
      BigDecimal take = lot.available().min(remaining);
      takes.add(new Take(lot, take));
      remaining = remaining.subtract(take);
    }
    if (remaining.signum() > 0) {
      throw new StockException(
          StockException.Kind.INVALID_TRANSITION,
          "Stock utilisable insuffisant (lots périmés exclus).");
    }
    return List.copyOf(takes);
  }
}
