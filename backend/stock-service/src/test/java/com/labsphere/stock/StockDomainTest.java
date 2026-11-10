package com.labsphere.stock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.stock.application.MovementService;
import com.labsphere.stock.application.StockActor;
import com.labsphere.stock.application.StockStore;
import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.Quantities;
import com.labsphere.stock.domain.StockException;
import com.labsphere.stock.domain.StockLevel;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StockDomainTest {
  private static final LocalDate TODAY = LocalDate.of(2026, 11, 8);
  private static final Instant NOW = Instant.parse("2026-11-08T10:00:00Z");

  @Test
  void fefoTakesEarliestExpiryFirstSkipsExpiredAndRefusesShortfalls() {
    Lot expired = lot(1, "5", TODAY.minusDays(1));
    Lot soon = lot(2, "2", TODAY.plusDays(3));
    Lot later = lot(3, "4", TODAY.plusDays(90));
    Lot undated = lot(4, "10", null);
    Lot empty = lot(5, "0", TODAY.plusDays(1));
    List<Lot> lots = List.of(undated, later, expired, empty, soon);

    List<Lot.Take> takes = Lot.allocate(lots, new BigDecimal("3.5"), TODAY);
    assertThat(takes.stream().map(t -> t.lot().id()).toList()).containsExactly(2L, 3L);
    assertThat(takes.get(0).quantity()).isEqualByComparingTo("2");
    assertThat(takes.get(1).quantity()).isEqualByComparingTo("1.5");
    assertThat(Lot.allocate(lots, new BigDecimal("16"), TODAY)).hasSize(3);
    // The expired lot's 5 units are never usable: 16 is available, 16.001 is not.
    assertThatThrownBy(() -> Lot.allocate(lots, new BigDecimal("16.001"), TODAY))
        .isInstanceOfSatisfying(
            StockException.class,
            error -> assertThat(error.kind()).isEqualTo(StockException.Kind.INVALID_TRANSITION));
    assertInvalid(() -> Lot.allocate(lots, BigDecimal.ZERO, TODAY));
    assertThat(soon.expiry(TODAY, 30)).isEqualTo(Lot.Expiry.SOON);
    assertThat(expired.expiry(TODAY, 30)).isEqualTo(Lot.Expiry.EXPIRED);
    assertThat(later.expiry(TODAY, 30)).isNull();
    assertThat(undated.expiry(TODAY, 30)).isNull();
    assertThat(empty.expiry(TODAY, 30)).isNull();
  }

  @Test
  void quantitiesReceiptsAndLevelsAreValidated() {
    assertThat(Quantities.positive(new BigDecimal("0.001"))).isEqualByComparingTo("0.001");
    assertInvalid(() -> Quantities.positive(new BigDecimal("0.0001")));
    assertInvalid(() -> Quantities.positive(BigDecimal.ZERO));
    assertInvalid(() -> Quantities.positive(null));
    assertInvalid(() -> Quantities.nonNegative(new BigDecimal("-1")));
    assertInvalid(() -> Quantities.delta(BigDecimal.ZERO));
    assertInvalid(() -> Quantities.delta(new BigDecimal("100000000000")));
    assertThat(Quantities.delta(new BigDecimal("-2"))).isEqualByComparingTo("-2");

    assertInvalid(() -> new Lot.Receipt("L1", BigDecimal.ONE, null, null, null));
    assertInvalid(() -> new Lot.Receipt("L1", BigDecimal.ONE, TODAY, TODAY.minusDays(1), null));
    assertInvalid(() -> new Lot.Receipt(" ", BigDecimal.ONE, TODAY, null, null));
    assertThat(new Lot.Receipt(" L1 ", BigDecimal.ONE, TODAY, TODAY, null).lotNumber())
        .isEqualTo("L1");

    BigDecimal five = new BigDecimal("5");
    assertThat(StockLevel.of(new BigDecimal("6"), five)).isEqualTo(StockLevel.NORMAL);
    assertThat(StockLevel.of(five, five)).isEqualTo(StockLevel.FAIBLE);
    assertThat(StockLevel.of(BigDecimal.ZERO, five)).isEqualTo(StockLevel.CRITIQUE);
    assertThat(StockLevel.of(BigDecimal.ZERO, BigDecimal.ZERO)).isEqualTo(StockLevel.NORMAL);
    assertThat(StockLevel.CRITIQUE.worseThan(StockLevel.FAIBLE)).isTrue();
    assertThat(StockLevel.FAIBLE.worseThan(StockLevel.FAIBLE)).isFalse();
  }

  @Test
  void productsChemicalsAndActorsFollowTheirRules() {
    var ethanol = new ProductDetails.Chemical("C2H6O", "64-17-5", "GHS02", "3", null, null);
    var details =
        new ProductDetails(
            "ETH-1", "Éthanol", ProductDetails.Type.CHIMIQUE, " ", null, null, null, ethanol);
    assertThat(details.unit()).isEqualTo("unite");
    assertThat(details.minimumStock()).isEqualByComparingTo("0");
    new ProductDetails.Chemical(null, "7732-18-5", null, null, null, 4L);
    assertInvalid(() -> new ProductDetails.Chemical(null, "64-17-6", null, null, null, null));
    assertInvalid(() -> new ProductDetails.Chemical(null, "6417-5", null, null, null, null));
    assertInvalid(
        () ->
            new ProductDetails(
                "P", "Pièce", ProductDetails.Type.PIECE_DETACHEE, null, null, null, null, ethanol));
    assertInvalid(() -> new ProductDetails("P", "x", null, null, null, null, null, null));

    Product product = new Product(1, details, new BigDecimal("3"), true, 2, NOW, NOW);
    product.requireChange(2);
    assertThatThrownBy(() -> product.requireChange(1)).isInstanceOf(StockException.class);
    assertThatThrownBy(product::requireDeactivatable).isInstanceOf(StockException.class);
    assertThatThrownBy(
            () ->
                product.requireCompatible(
                    new ProductDetails(
                        "ETH-1",
                        "x",
                        ProductDetails.Type.CONSOMMABLE,
                        null,
                        null,
                        null,
                        null,
                        null)))
        .isInstanceOf(StockException.class);
    Product inactive = new Product(1, details, BigDecimal.ZERO, false, 2, NOW, NOW);
    inactive.requireDeactivatable();
    assertThatThrownBy(inactive::requireActive).isInstanceOf(StockException.class);

    assertThatThrownBy(() -> new StockActor("u", Set.of("UTILISATEUR"), Set.of()).requireHandle())
        .isInstanceOf(StockException.class);
    assertThatThrownBy(() -> new StockActor("t", Set.of("TECHNICIEN"), Set.of()).requireManage())
        .isInstanceOf(StockException.class);
    assertThatThrownBy(() -> new StockActor("x", Set.of("OTHER"), Set.of()).requireRead())
        .isInstanceOf(StockException.class);
    assertThatThrownBy(() -> new StockActor(null, Set.of(), Set.of()))
        .isInstanceOf(StockException.class);
    new StockActor("t", Set.of("TECHNICIEN"), Set.of()).requireHandle();
    new StockActor("m", Set.of("RESPONSABLE_POLE"), Set.of()).requireManage();

    assertInvalid(() -> new StockStore.ProductSearch("x".repeat(101), null, false, 1, 10));
    assertInvalid(() -> new StockStore.ProductSearch(null, null, false, 0, 10));
    assertInvalid(() -> new MovementService.PieceUsed(null, 1, 1, null, BigDecimal.ONE, "t"));
    assertInvalid(
        () -> new MovementService.PieceUsed(UUID.randomUUID(), 0, 1, null, BigDecimal.ONE, "t"));
    assertInvalid(
        () -> new MovementService.PieceUsed(UUID.randomUUID(), 1, 1, null, BigDecimal.ZERO, "t"));
    assertInvalid(
        () -> new MovementService.PieceUsed(UUID.randomUUID(), 1, 1, null, BigDecimal.ONE, " "));
  }

  private static Lot lot(long id, String available, LocalDate expires) {
    return new Lot(
        id,
        1,
        "L" + id,
        TODAY.minusDays(30 - id),
        expires,
        new BigDecimal("10"),
        new BigDecimal(available),
        null);
  }

  private static void assertInvalid(Runnable action) {
    assertThatThrownBy(action::run)
        .isInstanceOfSatisfying(
            StockException.class,
            error -> assertThat(error.kind()).isEqualTo(StockException.Kind.INVALID_INPUT));
  }
}
