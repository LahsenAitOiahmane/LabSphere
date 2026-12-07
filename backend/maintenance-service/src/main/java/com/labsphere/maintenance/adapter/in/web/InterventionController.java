package com.labsphere.maintenance.adapter.in.web;

import static com.labsphere.maintenance.adapter.in.web.MaintenancePrincipal.actor;
import static com.labsphere.maintenance.adapter.in.web.MaintenancePrincipal.version;

import com.labsphere.maintenance.adapter.in.web.InterventionDtos.AssignmentRequest;
import com.labsphere.maintenance.adapter.in.web.InterventionDtos.DecisionRequest;
import com.labsphere.maintenance.adapter.in.web.InterventionDtos.InterventionRequest;
import com.labsphere.maintenance.adapter.in.web.InterventionDtos.InterventionResponse;
import com.labsphere.maintenance.adapter.in.web.InterventionDtos.ResolutionRequest;
import com.labsphere.maintenance.application.InterventionService;
import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.application.MaintenancePage;
import com.labsphere.maintenance.application.MaintenanceStore;
import com.labsphere.maintenance.application.Searches.InterventionSearch;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/interventions")
public class InterventionController {
  private final InterventionService service;

  public InterventionController(InterventionService service) {
    this.service = service;
  }

  @GetMapping
  public MaintenancePage<InterventionResponse> search(
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(required = false) InterventionStatus status,
      @RequestParam(defaultValue = "false") boolean mine,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    var result =
        service.search(new InterventionSearch(pole, equipmentId, status, mine, page, size), actor);
    return new MaintenancePage<>(
        result.items().stream().map(item -> InterventionResponse.from(item, actor)).toList(),
        result.total(),
        result.page(),
        result.size());
  }

  @GetMapping("/{id}")
  public ResponseEntity<InterventionResponse> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(service.get(id, actor), actor);
  }

  @PostMapping
  public ResponseEntity<InterventionResponse> declare(
      @Valid @RequestBody InterventionRequest request,
      @RequestHeader("Idempotency-Key") UUID requestKey,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    Intervention created = service.declare(request.declaration(), requestKey, actor);
    return ResponseEntity.created(URI.create("/api/v1/interventions/" + created.id()))
        .eTag(Long.toString(created.version()))
        .body(InterventionResponse.from(created, actor));
  }

  @PostMapping("/{id}/assignment")
  public ResponseEntity<InterventionResponse> assign(
      @PathVariable @Positive long id,
      @Valid @RequestBody AssignmentRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(
        service.assign(id, request.technician(), request.providerId(), version(ifMatch), actor),
        actor);
  }

  @PostMapping("/{id}/start")
  public ResponseEntity<InterventionResponse> start(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(service.start(id, version(ifMatch), actor), actor);
  }

  @PostMapping("/{id}/resolution")
  public ResponseEntity<InterventionResponse> resolve(
      @PathVariable @Positive long id,
      @Valid @RequestBody ResolutionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(service.resolve(id, request.resolution(), version(ifMatch), actor), actor);
  }

  @PostMapping("/{id}/validation")
  public ResponseEntity<InterventionResponse> validate(
      @PathVariable @Positive long id,
      @Valid @RequestBody(required = false) DecisionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(
        service.validate(id, version(ifMatch), DecisionRequest.comment(request), actor), actor);
  }

  @PostMapping("/{id}/rejection")
  public ResponseEntity<InterventionResponse> reject(
      @PathVariable @Positive long id,
      @Valid @RequestBody DecisionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(service.reject(id, version(ifMatch), request.comment(), actor), actor);
  }

  @PostMapping("/{id}/cancellation")
  public ResponseEntity<InterventionResponse> cancel(
      @PathVariable @Positive long id,
      @Valid @RequestBody DecisionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    MaintenanceActor actor = actor(authentication);
    return respond(service.cancel(id, version(ifMatch), request.comment(), actor), actor);
  }

  @GetMapping("/{id}/history")
  public List<MaintenanceStore.StatusChange> history(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return service.history(id, actor(authentication));
  }

  @GetMapping("/{id}/parts")
  public List<MaintenanceStore.RecordedPart> parts(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return service.parts(id, actor(authentication));
  }

  private static ResponseEntity<InterventionResponse> respond(
      Intervention item, MaintenanceActor actor) {
    return ResponseEntity.ok()
        .eTag(Long.toString(item.version()))
        .body(InterventionResponse.from(item, actor));
  }
}
