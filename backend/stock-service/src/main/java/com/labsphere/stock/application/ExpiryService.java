package com.labsphere.stock.application;

import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.StockException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.time.Clock;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lots expiring within the window (PEREMPTION_PROCHE) or expired (PEREMPTION_DEPASSEE). */
@Service
public class ExpiryService {
  private static final int SCAN_BATCH = 1000;
  private final StockStore store;
  private final Clock clock;
  private final int windowDays;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public ExpiryService(
      StockStore store,
      Clock clock,
      @Value("${labsphere.stock.expiry-window-days:30}") int windowDays) {
    this.store = store;
    this.clock = clock;
    this.windowDays = windowDays;
  }

  @Transactional(readOnly = true)
  public List<Lot> expiring(int withinDays, StockActor actor) {
    actor.requireRead();
    if (withinDays < 0 || withinDays > 366)
      throw StockException.invalid("Fenêtre de péremption invalide (0 à 366 jours).");
    return store.lotsExpiringBy(LocalDate.now(clock).plusDays(withinDays), SCAN_BATCH);
  }

  /** Records each lot alert once per due date and kind; safe to rerun. */
  @Transactional
  public int scan(LocalDate today) {
    int recorded = 0;
    for (Lot lot : store.lotsExpiringBy(today.plusDays(windowDays), SCAN_BATCH)) {
      Lot.Expiry kind = lot.expiry(today, windowDays);
      if (kind == null || !store.recordExpiry(lot, kind)) continue;
      Map<String, Object> payload = new LinkedHashMap<>();
      payload.put("id", UUID.randomUUID());
      payload.put("schemaVersion", 1);
      payload.put("producer", "stock-service");
      payload.put("actor", "system:stock-expiry");
      payload.put("occurredAt", clock.instant().toString());
      payload.put("productId", lot.productId());
      payload.put("lotId", lot.id());
      payload.put("lotNumber", lot.lotNumber());
      payload.put("expiresOn", lot.expiresOn().toString());
      payload.put("available", lot.available());
      payload.put(
          "alert", kind == Lot.Expiry.EXPIRED ? "PEREMPTION_DEPASSEE" : "PEREMPTION_PROCHE");
      store.publish("Lot", lot.id(), "LotPeremption." + kind.name() + ".v1", payload);
      recorded++;
    }
    return recorded;
  }

  public LocalDate today() {
    return LocalDate.now(clock);
  }
}
