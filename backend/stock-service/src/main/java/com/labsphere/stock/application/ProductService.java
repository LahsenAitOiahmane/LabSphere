package com.labsphere.stock.application;

import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.StockException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Product catalogue (SCRUM-90). Balances only change through {@link MovementService}. */
@Service
public class ProductService {
  private final StockStore store;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public ProductService(StockStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StockPage<Product> search(StockStore.ProductSearch search, StockActor actor) {
    actor.requireRead();
    return store.searchProducts(search);
  }

  @Transactional(readOnly = true)
  public Product get(long id, StockActor actor) {
    actor.requireRead();
    return store.findProduct(id).orElseThrow(ProductService::notFound);
  }

  @Transactional
  public Product create(ProductDetails details, StockActor actor) {
    actor.requireManage();
    return store.createProduct(details, actor.subject());
  }

  @Transactional
  public Product update(long id, ProductDetails details, long version, StockActor actor) {
    actor.requireManage();
    Product existing = get(id, actor);
    existing.requireChange(version);
    existing.requireCompatible(details);
    return store.updateProduct(existing, details, true, actor.subject());
  }

  @Transactional
  public void deactivate(long id, long version, StockActor actor) {
    actor.requireManage();
    Product existing = store.lockProduct(id).orElseThrow(ProductService::notFound);
    existing.requireChange(version);
    existing.requireDeactivatable();
    store.updateProduct(existing, existing.details(), false, actor.subject());
  }

  @Transactional(readOnly = true)
  public List<Lot> lots(long id, StockActor actor) {
    return store.lots(get(id, actor).id());
  }

  @Transactional(readOnly = true)
  public StockPage<Movement> movements(long id, int page, int size, StockActor actor) {
    StockStore.requirePaging(page, size);
    return store.movements(get(id, actor).id(), page, size);
  }

  static StockException notFound() {
    return new StockException(StockException.Kind.NOT_FOUND, "Produit introuvable.");
  }
}
