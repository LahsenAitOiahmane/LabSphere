package com.labsphere.calibration.adapter.in.web;

import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.actor;
import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.version;

import com.labsphere.calibration.adapter.in.web.CalibrationDtos.ActionRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.AnalysisRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.NonConformityRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.VerificationRequest;
import com.labsphere.calibration.application.CalibrationPage;
import com.labsphere.calibration.application.NonConformityService;
import com.labsphere.calibration.application.Searches.NonConformitySearch;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.NonConformity;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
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
@RequestMapping("/api/v1/non-conformities")
public class NonConformityController {
  private final NonConformityService service;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public NonConformityController(NonConformityService service) {
    this.service = service;
  }

  @GetMapping
  public CalibrationPage<NonConformity> search(
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(required = false) NonConformity.Status status,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    return service.search(
        new NonConformitySearch(pole, equipmentId, status, page, size), actor(authentication));
  }

  @GetMapping("/{id}")
  public ResponseEntity<NonConformity> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return respond(service.get(id, actor(authentication)));
  }

  @PostMapping
  public ResponseEntity<NonConformity> open(
      @Valid @RequestBody NonConformityRequest request, JwtAuthenticationToken authentication) {
    NonConformity nc = service.open(request.opening(), actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/non-conformities/" + nc.id()))
        .eTag(Long.toString(nc.version()))
        .body(nc);
  }

  @PostMapping("/{id}/analysis")
  public ResponseEntity<NonConformity> analyse(
      @PathVariable @Positive long id,
      @Valid @RequestBody AnalysisRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(
        service.analyse(
            id, request.cause(), request.impact(), version(ifMatch), actor(authentication)));
  }

  @GetMapping("/{id}/actions")
  public List<CorrectiveAction> actions(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return service.actions(id, actor(authentication));
  }

  @PostMapping("/{id}/actions")
  public ResponseEntity<CorrectiveAction> addAction(
      @PathVariable @Positive long id,
      @Valid @RequestBody ActionRequest request,
      JwtAuthenticationToken authentication) {
    CorrectiveAction action =
        service.addAction(
            id,
            request.type(),
            request.description(),
            request.responsible(),
            request.dueDate(),
            actor(authentication));
    return ResponseEntity.created(
            URI.create("/api/v1/non-conformities/" + id + "/actions/" + action.id()))
        .body(action);
  }

  @PostMapping("/{id}/actions/{actionId}/completion")
  public CorrectiveAction completeAction(
      @PathVariable @Positive long id,
      @PathVariable @Positive long actionId,
      JwtAuthenticationToken authentication) {
    return service.completeAction(id, actionId, actor(authentication));
  }

  @PostMapping("/{id}/treatment")
  public ResponseEntity<NonConformity> startActions(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(service.startActions(id, version(ifMatch), actor(authentication)));
  }

  @PostMapping("/{id}/verification-request")
  public ResponseEntity<NonConformity> requestVerification(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(service.requestVerification(id, version(ifMatch), actor(authentication)));
  }

  @PostMapping("/{id}/verification")
  public ResponseEntity<NonConformity> verify(
      @PathVariable @Positive long id,
      @Valid @RequestBody VerificationRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(
        service.verify(id, request.effective(), version(ifMatch), actor(authentication)));
  }

  private static ResponseEntity<NonConformity> respond(NonConformity nc) {
    return ResponseEntity.ok().eTag(Long.toString(nc.version())).body(nc);
  }
}
