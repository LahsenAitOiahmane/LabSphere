package com.labsphere.calibration.adapter.in.web;

import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.Measure;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.PlanDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

/** HTTP contract (see openapi/calibration-api.yaml). */
public final class CalibrationDtos {
  private CalibrationDtos() {}

  // ---------------------------------------------------------------- plans

  public record PlanRequest(
      @NotNull @Positive Long equipmentId,
      @NotBlank @Size(max = 20) String calibrationType,
      @NotBlank @Size(max = 120) String parameter,
      @Positive Long standardId,
      @NotNull BigDecimal tolerance,
      @Size(max = 20) String unit,
      @NotNull @Min(1) @Max(3650) Integer periodicityDays,
      @NotNull LocalDate nextDueDate) {
    PlanDetails details() {
      return new PlanDetails(
          calibrationType, parameter, standardId, tolerance, unit, periodicityDays, nextDueDate);
    }
  }

  public record PlanResponse(
      long id,
      long equipmentId,
      String equipmentCode,
      String pole,
      String calibrationType,
      String parameter,
      Long standardId,
      BigDecimal tolerance,
      String unit,
      int periodicityDays,
      LocalDate nextDueDate,
      boolean active,
      long version,
      Instant createdAt,
      Instant updatedAt) {
    static PlanResponse from(CalibrationPlan plan) {
      PlanDetails d = plan.details();
      return new PlanResponse(
          plan.id(),
          plan.equipmentId(),
          plan.equipmentCode(),
          plan.pole(),
          d.calibrationType(),
          d.parameter(),
          d.standardId(),
          d.tolerance(),
          d.unit(),
          d.periodicityDays(),
          d.nextDueDate(),
          plan.active(),
          plan.version(),
          plan.createdAt(),
          plan.updatedAt());
    }
  }

  // ---------------------------------------------------------------- calibrations

  public record CalibrationRequest(
      @NotNull @Positive Long equipmentId,
      @Positive Long planId,
      @Positive Long standardId,
      @Size(max = 20) String calibrationType,
      @NotNull LocalDate calibrationDate,
      @Size(max = 4000) String remarks) {}

  public record MeasureRequest(
      @NotBlank @Size(max = 120) String parameter,
      @NotNull BigDecimal referenceValue,
      @NotNull BigDecimal measuredValue,
      @NotNull BigDecimal tolerance,
      @Size(max = 20) String unit,
      BigDecimal uncertainty) {
    Measure measure() {
      return new Measure(parameter, referenceValue, measuredValue, tolerance, unit, uncertainty);
    }
  }

  public record MeasuresRequest(
      @NotEmpty @Size(max = Calibration.MAX_MEASURES) @Valid List<MeasureRequest> measures,
      BigDecimal globalUncertainty) {
    public MeasuresRequest {
      measures =
          measures == null
              ? null
              : List.copyOf(measures.stream().filter(Objects::nonNull).toList());
    }

    List<Measure> domain() {
      return measures.stream().map(MeasureRequest::measure).toList();
    }
  }

  public record MeasureResponse(
      String parameter,
      BigDecimal referenceValue,
      BigDecimal measuredValue,
      BigDecimal deviation,
      BigDecimal tolerance,
      String unit,
      BigDecimal uncertainty,
      boolean conforming) {
    static MeasureResponse from(Measure m) {
      return new MeasureResponse(
          m.parameter(),
          m.referenceValue(),
          m.measuredValue(),
          m.deviation(),
          m.tolerance(),
          m.unit(),
          m.uncertainty(),
          m.conforming());
    }
  }

  public record SubmissionRequest(@NotNull @Positive Long certificateDocumentId) {}

  public record DecisionRequest(@NotNull Conformity decision) {}

  public record CalibrationResponse(
      long id,
      String code,
      long equipmentId,
      String equipmentCode,
      String pole,
      Long planId,
      Long standardId,
      String calibrationType,
      LocalDate calibrationDate,
      String operator,
      CalibrationStatus status,
      Conformity conformity,
      BigDecimal globalUncertainty,
      String decidedBy,
      Instant decidedAt,
      String signatureHash,
      LocalDate nextDate,
      Long certificateDocumentId,
      String remarks,
      long version,
      Instant createdAt,
      Instant updatedAt) {
    static CalibrationResponse from(Calibration c) {
      return new CalibrationResponse(
          c.id(),
          c.code(),
          c.equipmentId(),
          c.equipmentCode(),
          c.pole(),
          c.planId(),
          c.standardId(),
          c.calibrationType(),
          c.calibrationDate(),
          c.operator(),
          c.status(),
          c.conformity(),
          c.globalUncertainty(),
          c.decidedBy(),
          c.decidedAt(),
          c.signatureHash(),
          c.nextDate(),
          c.certificateDocumentId(),
          c.remarks(),
          c.version(),
          c.createdAt(),
          c.updatedAt());
    }
  }

  // ---------------------------------------------------------------- non-conformities

  public record NonConformityRequest(
      @NotNull @Positive Long equipmentId,
      @Positive Long calibrationId,
      @Positive Long interventionId,
      @NotNull NonConformity.Origin origin,
      @NotNull NonConformity.Gravity gravity,
      @NotBlank @Size(max = 4000) String description) {
    NonConformity.Opening opening() {
      return new NonConformity.Opening(
          equipmentId, calibrationId, interventionId, origin, gravity, description);
    }
  }

  public record AnalysisRequest(
      @NotBlank @Size(max = 4000) String cause, @NotBlank @Size(max = 4000) String impact) {}

  public record ActionRequest(
      @NotNull CorrectiveAction.Type type,
      @NotBlank @Size(max = 4000) String description,
      @NotBlank @Size(max = 255) String responsible,
      LocalDate dueDate) {}

  public record VerificationRequest(@NotNull Boolean effective) {}
}
