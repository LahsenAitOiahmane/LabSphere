package com.labsphere.stock.adapter.in.web;

import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.StockLevel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** HTTP contract (see openapi/stock-api.yaml). */
public final class StockDtos {
  private StockDtos() {}

  public record ChemicalRequest(
      @Size(max = 80) String formula,
      @Size(max = 20) String casNumber,
      @Size(max = 500) String hazardPictograms,
      @Size(max = 40) String storageClass,
      @Size(max = 2000) String incompatibilities,
      @Positive Long safetyDataSheetId) {
    ProductDetails.Chemical domain() {
      return new ProductDetails.Chemical(
          formula, casNumber, hazardPictograms, storageClass, incompatibilities, safetyDataSheetId);
    }
  }

  public record ProductRequest(
      @NotBlank @Size(max = 60) String reference,
      @NotBlank @Size(max = 200) String name,
      @NotNull ProductDetails.Type type,
      @Size(max = 20) String unit,
      @Size(max = 80) String manufacturerReference,
      @Size(max = 120) String location,
      BigDecimal minimumStock,
      @Valid ChemicalRequest chemical) {
    ProductDetails details() {
      return new ProductDetails(
          reference,
          name,
          type,
          unit,
          manufacturerReference,
          location,
          minimumStock,
          chemical == null ? null : chemical.domain());
    }
  }

  public record ProductResponse(
      long id,
      String reference,
      String name,
      ProductDetails.Type type,
      String unit,
      String manufacturerReference,
      String location,
      BigDecimal minimumStock,
      BigDecimal currentStock,
      StockLevel level,
      ProductDetails.Chemical chemical,
      boolean active,
      long version,
      Instant createdAt,
      Instant updatedAt) {
    static ProductResponse from(Product p) {
      ProductDetails d = p.details();
      return new ProductResponse(
          p.id(),
          d.reference(),
          d.name(),
          d.type(),
          d.unit(),
          d.manufacturerReference(),
          d.location(),
          d.minimumStock(),
          p.currentStock(),
          p.level(),
          d.chemical(),
          p.active(),
          p.version(),
          p.createdAt(),
          p.updatedAt());
    }
  }

  public record ReceiptRequest(
      @NotBlank @Size(max = 60) String lotNumber,
      @NotNull BigDecimal quantity,
      @NotNull LocalDate receivedOn,
      LocalDate expiresOn,
      @Size(max = 120) String location) {
    Lot.Receipt receipt() {
      return new Lot.Receipt(lotNumber, quantity, receivedOn, expiresOn, location);
    }
  }

  public record ConsumptionRequest(
      @NotNull BigDecimal quantity,
      @NotBlank @Size(max = 255) String reason,
      @Positive Long interventionId) {}

  public record AdjustmentRequest(
      @NotNull @Positive Long lotId,
      @NotNull BigDecimal delta,
      @NotBlank @Size(max = 255) String reason) {}

  public record PieceUsedRequest(
      @NotNull UUID eventId,
      @NotNull @Positive Long interventionId,
      @NotNull @Positive Long productId,
      @Size(max = 80) String reference,
      @NotNull BigDecimal quantity) {}
}
