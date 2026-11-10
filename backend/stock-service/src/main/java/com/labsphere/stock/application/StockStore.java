package com.labsphere.stock.application;

import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.StockException;
import com.labsphere.stock.domain.Values;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Persistence port. Locking methods must be called inside the use-case transaction. */
public interface StockStore {
  record ProductSearch(
      String q, ProductDetails.Type type, boolean belowMinimum, int page, int size) {
    public ProductSearch {
      q = q == null ? "" : q.strip();
      if (q.length() > 100) throw StockException.invalid("Recherche trop longue.");
      requirePaging(page, size);
    }
  }

  record NewMovement(
      long productId,
      long lotId,
      Movement.Type type,
      BigDecimal quantity,
      BigDecimal balanceAfter,
      String reason,
      Long interventionId,
      String actor) {
    public NewMovement {
      reason = Values.optional(reason, 255);
    }
  }

  static void requirePaging(int page, int size) {
    if (page < 1 || page > 1000000 || size < 1 || size > 100)
      throw StockException.invalid("Pagination invalide.");
  }

  // products
  Optional<Product> findProduct(long id);

  StockPage<Product> searchProducts(ProductSearch search);

  Product createProduct(ProductDetails details, String actor);

  Product updateProduct(Product existing, ProductDetails details, boolean active, String actor);

  /** {@code SELECT … FOR UPDATE}: serialises every movement of the product. */
  Optional<Product> lockProduct(long id);

  void setBalance(long productId, BigDecimal balance);

  // lots and ledger
  List<Lot> lots(long productId);

  /** The product's lots with stock, locked, in FEFO order. */
  List<Lot> lockAvailableLots(long productId);

  Optional<Lot> lockLot(long lotId);

  Lot insertLot(long productId, Lot.Receipt receipt);

  void setLotAvailable(long lotId, BigDecimal available);

  Movement insertMovement(NewMovement movement);

  StockPage<Movement> movements(long productId, int page, int size);

  List<Lot> lotsExpiringBy(LocalDate limit, int max);

  boolean recordExpiry(Lot lot, Lot.Expiry kind);

  // idempotency
  /** Transaction-scoped advisory lock serialising retries of the same key or event. */
  void lockKey(String key);

  /** Stored response for this caller/key; conflict when the key was used for another request. */
  Optional<String> replayCommand(String actor, UUID key, String request);

  void rememberCommand(String actor, UUID key, String request, String response);

  Optional<String> processedEvent(UUID eventId);

  void markEventProcessed(UUID eventId, String type, String result);

  // traceability
  void audit(String entity, long id, String action, Object before, Object after, String actor);

  void publish(String aggregate, long id, String type, Map<String, Object> payload);
}
