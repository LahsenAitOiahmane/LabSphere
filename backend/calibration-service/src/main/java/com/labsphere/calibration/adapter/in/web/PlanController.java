package com.labsphere.calibration.adapter.in.web;

import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.actor;
import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.version;

import com.labsphere.calibration.adapter.in.web.CalibrationDtos.PlanRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.PlanResponse;
import com.labsphere.calibration.application.CalibrationPage;
import com.labsphere.calibration.application.PlanService;
import com.labsphere.calibration.application.Searches.PlanSearch;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.PlanDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.net.URI;
import java.time.LocalDate;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/calibration-plans")
public class PlanController {
  public record PlanUpdateRequest(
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

  private final PlanService service;

  public PlanController(PlanService service) {
    this.service = service;
  }

  @GetMapping
  public CalibrationPage<PlanResponse> search(
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(required = false) Integer dueWithinDays,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    var result =
        service.search(
            new PlanSearch(pole, equipmentId, dueWithinDays, page, size), actor(authentication));
    return new CalibrationPage<>(
        result.items().stream().map(PlanResponse::from).toList(),
        result.total(),
        result.page(),
        result.size());
  }

  @GetMapping("/{id}")
  public ResponseEntity<PlanResponse> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return respond(service.get(id, actor(authentication)));
  }

  @PostMapping
  public ResponseEntity<PlanResponse> create(
      @Valid @RequestBody PlanRequest request, JwtAuthenticationToken authentication) {
    CalibrationPlan plan =
        service.create(request.equipmentId(), request.details(), actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/calibration-plans/" + plan.id()))
        .eTag(Long.toString(plan.version()))
        .body(PlanResponse.from(plan));
  }

  @PutMapping("/{id}")
  public ResponseEntity<PlanResponse> update(
      @PathVariable @Positive long id,
      @Valid @RequestBody PlanUpdateRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(service.update(id, request.details(), version(ifMatch), actor(authentication)));
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> deactivate(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    service.deactivate(id, version(ifMatch), actor(authentication));
    return ResponseEntity.noContent().build();
  }

  private static ResponseEntity<PlanResponse> respond(CalibrationPlan plan) {
    return ResponseEntity.ok().eTag(Long.toString(plan.version())).body(PlanResponse.from(plan));
  }
}
