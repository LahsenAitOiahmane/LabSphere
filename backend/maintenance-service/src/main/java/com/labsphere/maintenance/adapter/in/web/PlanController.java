package com.labsphere.maintenance.adapter.in.web;

import static com.labsphere.maintenance.adapter.in.web.MaintenancePrincipal.actor;
import static com.labsphere.maintenance.adapter.in.web.MaintenancePrincipal.version;

import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.application.MaintenancePage;
import com.labsphere.maintenance.application.PlanService;
import com.labsphere.maintenance.application.Searches.PlanSearch;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.PlanDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.Instant;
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
@RequestMapping("/api/v1/maintenance-plans")
public class PlanController {
  public record PlanRequest(
      @NotNull @Positive Long equipmentId,
      @NotBlank @Size(max = 200) String label,
      @NotNull @Min(1) @Max(3650) Integer frequencyDays,
      LocalDate lastDate,
      LocalDate nextDate) {}

  public record PlanUpdateRequest(
      @NotBlank @Size(max = 200) String label,
      @NotNull @Min(1) @Max(3650) Integer frequencyDays,
      LocalDate lastDate,
      LocalDate nextDate) {
    PlanDetails details() {
      return new PlanDetails(label, frequencyDays, lastDate, nextDate);
    }
  }

  public record PlanResponse(
      long id,
      String code,
      long equipmentId,
      String equipmentCode,
      String pole,
      String label,
      int frequencyDays,
      LocalDate lastDate,
      LocalDate nextDate,
      boolean active,
      long version,
      Instant createdAt,
      Instant updatedAt) {
    static PlanResponse from(MaintenancePlan plan) {
      var d = plan.details();
      return new PlanResponse(
          plan.id(),
          plan.code(),
          plan.equipmentId(),
          plan.equipmentCode(),
          plan.pole(),
          d.label(),
          d.frequencyDays(),
          d.lastDate(),
          d.nextDate(),
          plan.active(),
          plan.version(),
          plan.createdAt(),
          plan.updatedAt());
    }
  }

  private final PlanService service;

  public PlanController(PlanService service) {
    this.service = service;
  }

  @GetMapping
  public MaintenancePage<PlanResponse> search(
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(required = false) Integer dueWithinDays,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    var result =
        service.search(
            new PlanSearch(pole, equipmentId, dueWithinDays, page, size), actor(authentication));
    return new MaintenancePage<>(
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
    MaintenanceActor actor = actor(authentication);
    MaintenancePlan plan =
        service.create(
            request.equipmentId(),
            new PlanDetails(
                request.label(), request.frequencyDays(), request.lastDate(), request.nextDate()),
            actor);
    return ResponseEntity.created(URI.create("/api/v1/maintenance-plans/" + plan.id()))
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

  private static ResponseEntity<PlanResponse> respond(MaintenancePlan plan) {
    return ResponseEntity.ok().eTag(Long.toString(plan.version())).body(PlanResponse.from(plan));
  }
}
