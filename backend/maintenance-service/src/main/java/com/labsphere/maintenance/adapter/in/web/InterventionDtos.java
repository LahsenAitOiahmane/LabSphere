package com.labsphere.maintenance.adapter.in.web;

import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.domain.Criticality;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionDeclaration;
import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.InterventionType;
import com.labsphere.maintenance.domain.Resolution;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** HTTP contract of the intervention workflow (see openapi/maintenance-api.yaml). */
public final class InterventionDtos {
  private InterventionDtos() {}

  public record InterventionRequest(
      @NotNull @Positive Long equipmentId,
      @Positive Long planId,
      @NotNull InterventionType type,
      Criticality criticality,
      Instant failureAt,
      @NotBlank @Size(max = 4000) String description) {
    InterventionDeclaration declaration() {
      return new InterventionDeclaration(
          equipmentId, planId, type, criticality, failureAt, description);
    }
  }

  public record AssignmentRequest(
      @NotBlank @Size(max = 255) String technician, @Positive Long providerId) {}

  public record PartRequest(
      @NotNull @Positive Long productId,
      @Size(max = 80) String reference,
      @NotNull @Positive BigDecimal quantity) {}

  public record ResolutionRequest(
      @NotBlank @Size(max = 4000) String actionTaken,
      BigDecimal cost,
      BigDecimal downtimeHours,
      @Valid @Size(max = Resolution.MAX_PARTS) List<PartRequest> parts) {
    public ResolutionRequest {
      parts = parts == null ? null : List.copyOf(parts.stream().filter(Objects::nonNull).toList());
    }

    Resolution resolution() {
      return new Resolution(
          actionTaken,
          cost,
          downtimeHours,
          parts == null
              ? List.of()
              : parts.stream()
                  .map(
                      part ->
                          new Resolution.PartUsage(
                              part.productId(), part.reference(), part.quantity()))
                  .toList());
    }
  }

  public record DecisionRequest(@Size(max = 2000) String comment) {
    static String comment(DecisionRequest request) {
      return request == null ? null : request.comment();
    }
  }

  public record InterventionResponse(
      long id,
      String code,
      long equipmentId,
      String equipmentCode,
      String pole,
      Long planId,
      InterventionType type,
      Criticality criticality,
      InterventionStatus status,
      Instant failureAt,
      String description,
      String declaredBy,
      String technician,
      String validatedBy,
      String resolvedBy,
      Long providerId,
      String actionTaken,
      BigDecimal cost,
      BigDecimal downtimeHours,
      Instant startedAt,
      Instant endedAt,
      Instant returnedToServiceAt,
      long version,
      Instant createdAt,
      Instant updatedAt) {
    static InterventionResponse from(Intervention i, MaintenanceActor actor) {
      boolean costs = actor.seesCosts();
      return new InterventionResponse(
          i.id(),
          i.code(),
          i.equipmentId(),
          i.equipmentCode(),
          i.pole(),
          i.planId(),
          i.type(),
          i.criticality(),
          i.status(),
          i.failureAt(),
          i.description(),
          i.declaredBy(),
          i.technician(),
          i.validatedBy(),
          i.resolvedBy(),
          i.providerId(),
          i.actionTaken(),
          costs ? i.cost() : null,
          i.downtimeHours(),
          i.startedAt(),
          i.endedAt(),
          i.returnedToServiceAt(),
          i.version(),
          i.createdAt(),
          i.updatedAt());
    }
  }
}
