package com.labsphere.stock.adapter.in.web;

import static com.labsphere.stock.adapter.in.web.StockPrincipal.actor;
import static com.labsphere.stock.adapter.in.web.StockPrincipal.version;

import com.labsphere.stock.adapter.in.web.StockDtos.AdjustmentRequest;
import com.labsphere.stock.adapter.in.web.StockDtos.ConsumptionRequest;
import com.labsphere.stock.adapter.in.web.StockDtos.PieceUsedRequest;
import com.labsphere.stock.adapter.in.web.StockDtos.ProductRequest;
import com.labsphere.stock.adapter.in.web.StockDtos.ProductResponse;
import com.labsphere.stock.adapter.in.web.StockDtos.ReceiptRequest;
import com.labsphere.stock.application.ExpiryService;
import com.labsphere.stock.application.MovementService;
import com.labsphere.stock.application.ProductService;
import com.labsphere.stock.application.StockPage;
import com.labsphere.stock.application.StockStore;
import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class StockController {
  private static final String PRODUCTS = "/api/v1/stock-products";

  /** Movement outcome as returned over HTTP; {@code applied=false} means a replay. */
  public record MovementResponse(
      ProductResponse product, List<Movement> movements, boolean applied) {
    public MovementResponse {
      movements = List.copyOf(movements);
    }

    static MovementResponse from(MovementService.Result result) {
      return new MovementResponse(
          ProductResponse.from(result.product()), result.movements(), result.applied());
    }
  }

  private final ProductService products;
  private final MovementService movements;
  private final ExpiryService expiry;

  public StockController(ProductService products, MovementService movements, ExpiryService expiry) {
    this.products = products;
    this.movements = movements;
    this.expiry = expiry;
  }

  @GetMapping(PRODUCTS)
  public StockPage<ProductResponse> search(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) ProductDetails.Type type,
      @RequestParam(defaultValue = "false") boolean belowMinimum,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    var result =
        products.search(
            new StockStore.ProductSearch(q, type, belowMinimum, page, size), actor(authentication));
    return new StockPage<>(
        result.items().stream().map(ProductResponse::from).toList(),
        result.total(),
        result.page(),
        result.size());
  }

  @GetMapping(PRODUCTS + "/{id}")
  public ResponseEntity<ProductResponse> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return respond(products.get(id, actor(authentication)));
  }

  @PostMapping(PRODUCTS)
  public ResponseEntity<ProductResponse> create(
      @Valid @RequestBody ProductRequest request, JwtAuthenticationToken authentication) {
    Product created = products.create(request.details(), actor(authentication));
    return ResponseEntity.created(URI.create(PRODUCTS + "/" + created.id()))
        .eTag(Long.toString(created.version()))
        .body(ProductResponse.from(created));
  }

  @PutMapping(PRODUCTS + "/{id}")
  public ResponseEntity<ProductResponse> update(
      @PathVariable @Positive long id,
      @Valid @RequestBody ProductRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(products.update(id, request.details(), version(ifMatch), actor(authentication)));
  }

  @DeleteMapping(PRODUCTS + "/{id}")
  public ResponseEntity<Void> deactivate(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    products.deactivate(id, version(ifMatch), actor(authentication));
    return ResponseEntity.noContent().build();
  }

  @GetMapping(PRODUCTS + "/{id}/lots")
  public List<Lot> lots(@PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return products.lots(id, actor(authentication));
  }

  @GetMapping(PRODUCTS + "/{id}/movements")
  public StockPage<Movement> ledger(
      @PathVariable @Positive long id,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int size,
      JwtAuthenticationToken authentication) {
    return products.movements(id, page, size, actor(authentication));
  }

  @PostMapping(PRODUCTS + "/{id}/receipts")
  public MovementResponse receive(
      @PathVariable @Positive long id,
      @Valid @RequestBody ReceiptRequest request,
      @RequestHeader("Idempotency-Key") UUID key,
      JwtAuthenticationToken authentication) {
    return MovementResponse.from(
        movements.receive(id, request.receipt(), key, actor(authentication)));
  }

  @PostMapping(PRODUCTS + "/{id}/consumptions")
  public MovementResponse consume(
      @PathVariable @Positive long id,
      @Valid @RequestBody ConsumptionRequest request,
      @RequestHeader("Idempotency-Key") UUID key,
      JwtAuthenticationToken authentication) {
    return MovementResponse.from(
        movements.consume(
            id,
            request.quantity(),
            request.reason(),
            request.interventionId(),
            key,
            actor(authentication)));
  }

  @PostMapping(PRODUCTS + "/{id}/adjustments")
  public MovementResponse adjust(
      @PathVariable @Positive long id,
      @Valid @RequestBody AdjustmentRequest request,
      @RequestHeader("Idempotency-Key") UUID key,
      JwtAuthenticationToken authentication) {
    return MovementResponse.from(
        movements.adjust(
            id, request.lotId(), request.delta(), request.reason(), key, actor(authentication)));
  }

  /**
   * Applies a maintenance {@code PieceUsed.v1} event. The RabbitMQ consumer will call the same
   * idempotent use case; until it exists this endpoint lets the event be applied or replayed.
   */
  @PostMapping("/api/v1/stock-events/piece-used")
  public MovementResponse pieceUsed(
      @Valid @RequestBody PieceUsedRequest request, JwtAuthenticationToken authentication) {
    return MovementResponse.from(
        movements.applyPieceUsed(
            new MovementService.PieceUsed(
                request.eventId(),
                request.interventionId(),
                request.productId(),
                request.reference(),
                request.quantity()),
            actor(authentication)));
  }

  @GetMapping("/api/v1/stock-lots/expiring")
  public List<Lot> expiring(
      @RequestParam(defaultValue = "30") int withinDays, JwtAuthenticationToken authentication) {
    return expiry.expiring(withinDays, actor(authentication));
  }

  private static ResponseEntity<ProductResponse> respond(Product product) {
    return ResponseEntity.ok()
        .eTag(Long.toString(product.version()))
        .body(ProductResponse.from(product));
  }
}
