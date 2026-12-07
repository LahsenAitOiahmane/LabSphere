package com.labsphere.stock.application;

import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.Quantities;
import com.labsphere.stock.domain.StockException;
import com.labsphere.stock.domain.StockLevel;
import com.labsphere.stock.domain.Values;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * The only path that changes stock (SCRUM-90/91). Each operation locks the product row and its
 * lots, writes immutable ledger lines, keeps {@code stock_actuel = Σ lots}, never goes negative and
 * raises {@code StockSousSeuil.v1} when the level gets worse — all in one transaction.
 */
@Service
public class MovementService {
  static final String PIECE_USED = "PieceUsed.v1";
  private final StockStore store;
  private final ObjectMapper json;
  private final Clock clock;

  /** Outcome of a stock operation: the product after it and the ledger lines written. */
  public record Result(Product product, List<Movement> movements, boolean applied) {
    public Result {
      movements = List.copyOf(movements);
    }
  }

  /**
   * Part consumption declared by maintenance-service (event {@code PieceUsed.v1}); {@code
   * declaredBy} is the event envelope's {@code actor}, recorded on the movement.
   */
  public record PieceUsed(
      UUID eventId,
      long interventionId,
      long productId,
      String reference,
      BigDecimal quantity,
      String declaredBy) {
    public PieceUsed {
      if (eventId == null) throw StockException.invalid("Identifiant d’événement obligatoire.");
      if (interventionId <= 0 || productId <= 0)
        throw StockException.invalid("Intervention et produit obligatoires.");
      reference = Values.optional(reference, 80);
      quantity = Quantities.positive(quantity);
      declaredBy = Values.required(declaredBy, 255);
    }
  }

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public MovementService(StockStore store, ObjectMapper json, Clock clock) {
    this.store = store;
    this.json = json;
    this.clock = clock;
  }

  @Transactional
  public Result receive(long productId, Lot.Receipt receipt, UUID key, StockActor actor) {
    actor.requireHandle();
    return once(
        actor,
        key,
        Map.of("op", "receive", "productId", productId, "receipt", receipt),
        () -> {
          Product before = lock(productId);
          Lot lot = store.insertLot(before.id(), receipt);
          BigDecimal balance = before.currentStock().add(receipt.quantity());
          store.setBalance(before.id(), balance);
          Movement line =
              store.insertMovement(
                  new StockStore.NewMovement(
                      before.id(),
                      lot.id(),
                      Movement.Type.ENTREE,
                      receipt.quantity(),
                      balance,
                      "Réception lot " + lot.lotNumber(),
                      null,
                      actor.subject()));
          return finish(before, "ENTREE", List.of(line), actor.subject());
        });
  }

  @Transactional
  public Result consume(
      long productId,
      BigDecimal quantity,
      String reason,
      Long interventionId,
      UUID key,
      StockActor actor) {
    actor.requireHandle();
    Map<String, Object> request = new LinkedHashMap<>();
    request.put("op", "consume");
    request.put("productId", productId);
    request.put("quantity", quantity);
    request.put("reason", reason);
    request.put("interventionId", interventionId);
    return once(
        actor,
        key,
        request,
        () ->
            takeOut(
                productId,
                quantity,
                Values.required(reason, 255),
                interventionId,
                actor.subject()));
  }

  /** Signed correction of one lot (inventory count, breakage…); managers only, reason required. */
  @Transactional
  public Result adjust(
      long productId, long lotId, BigDecimal delta, String reason, UUID key, StockActor actor) {
    actor.requireManage();
    Map<String, Object> request = new LinkedHashMap<>();
    request.put("op", "adjust");
    request.put("productId", productId);
    request.put("lotId", lotId);
    request.put("delta", delta);
    request.put("reason", reason);
    return once(
        actor,
        key,
        request,
        () -> {
          BigDecimal change = Quantities.delta(delta);
          String why = Values.required(reason, 255);
          Product before = lock(productId);
          Lot lot =
              store
                  .lockLot(lotId)
                  .filter(found -> found.productId() == before.id())
                  .orElseThrow(
                      () -> new StockException(StockException.Kind.NOT_FOUND, "Lot introuvable."));
          BigDecimal available = lot.available().add(change);
          if (available.signum() < 0 || available.compareTo(lot.initialQuantity()) > 0)
            throw new StockException(
                StockException.Kind.INVALID_TRANSITION,
                "L’ajustement sortirait le lot de [0, quantité reçue].");
          store.setLotAvailable(lot.id(), available);
          BigDecimal balance = before.currentStock().add(change);
          store.setBalance(before.id(), balance);
          Movement line =
              store.insertMovement(
                  new StockStore.NewMovement(
                      before.id(),
                      lot.id(),
                      Movement.Type.AJUSTEMENT,
                      change,
                      balance,
                      why,
                      null,
                      actor.subject()));
          return finish(before, "AJUSTEMENT", List.of(line), actor.subject());
        });
  }

  /**
   * Applies a maintenance part usage exactly once per event id (inbox). A redelivered event returns
   * the original outcome with {@code applied=false}; insufficient stock is refused so a consumer
   * can dead-letter the event instead of driving the balance negative.
   *
   * <p>Internal use case only: it trusts the event, so it is never exposed through the public API
   * or the gateway. Its sole caller is the maintenance event consumer on the internal broker
   * (RabbitMQ delivery is tracked separately). Users record manual usage through {@link #consume}.
   */
  @Transactional
  public Result applyPieceUsed(PieceUsed event) {
    store.lockKey("stock-event:" + event.eventId());
    var processed = store.processedEvent(event.eventId());
    if (processed.isPresent()) return replayed(processed.get());
    String reason =
        "Intervention "
            + event.interventionId()
            + (event.reference() == null ? "" : " — " + event.reference());
    Result result =
        takeOut(
            event.productId(),
            event.quantity(),
            reason,
            event.interventionId(),
            event.declaredBy());
    store.markEventProcessed(event.eventId(), PIECE_USED, json.writeValueAsString(result));
    return result;
  }

  private Result takeOut(
      long productId, BigDecimal quantity, String reason, Long interventionId, String actor) {
    if (interventionId != null) Values.positive(interventionId);
    Product before = lock(productId);
    List<Lot.Take> takes =
        Lot.allocate(store.lockAvailableLots(before.id()), quantity, LocalDate.now(clock));
    BigDecimal balance = before.currentStock();
    List<Movement> lines = new ArrayList<>();
    for (Lot.Take take : takes) {
      store.setLotAvailable(take.lot().id(), take.lot().available().subtract(take.quantity()));
      balance = balance.subtract(take.quantity());
      lines.add(
          store.insertMovement(
              new StockStore.NewMovement(
                  before.id(),
                  take.lot().id(),
                  Movement.Type.SORTIE,
                  take.quantity().negate(),
                  balance,
                  reason,
                  interventionId,
                  actor)));
    }
    store.setBalance(before.id(), balance);
    return finish(before, "SORTIE", lines, actor);
  }

  private Result finish(Product before, String action, List<Movement> lines, String actor) {
    Product after = store.findProduct(before.id()).orElseThrow();
    store.audit("Product", after.id(), action, before, after, actor);
    StockLevel previous = before.level();
    StockLevel now = after.level();
    if (now.worseThan(previous)) {
      Map<String, Object> payload = new LinkedHashMap<>();
      payload.put("id", UUID.randomUUID());
      payload.put("schemaVersion", 1);
      payload.put("producer", "stock-service");
      payload.put("actor", actor);
      payload.put("occurredAt", clock.instant().toString());
      payload.put("productId", after.id());
      payload.put("reference", after.details().reference());
      payload.put("name", after.details().name());
      payload.put("level", now.name());
      payload.put("currentStock", after.currentStock());
      payload.put("minimumStock", after.details().minimumStock());
      store.publish("Product", after.id(), "StockSousSeuil.v1", payload);
    }
    return new Result(after, lines, true);
  }

  private Product lock(long productId) {
    Product product = store.lockProduct(productId).orElseThrow(ProductService::notFound);
    product.requireActive();
    return product;
  }

  private Result once(StockActor actor, UUID key, Object request, Supplier<Result> operation) {
    if (key == null) throw StockException.invalid("Idempotency-Key obligatoire.");
    String requestJson = json.writeValueAsString(request);
    store.lockKey("stock-command:" + actor.subject() + ":" + key);
    var replay = store.replayCommand(actor.subject(), key, requestJson);
    if (replay.isPresent()) return replayed(replay.get());
    Result result = operation.get();
    store.rememberCommand(actor.subject(), key, requestJson, json.writeValueAsString(result));
    return result;
  }

  private Result replayed(String stored) {
    Result original = json.readValue(stored, Result.class);
    return new Result(original.product(), original.movements(), false);
  }
}
