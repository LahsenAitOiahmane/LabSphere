package com.labsphere.calibration.adapter.in.web;

import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.actor;
import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.version;

import com.labsphere.calibration.adapter.in.web.CalibrationDtos.CalibrationRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.CalibrationResponse;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.DecisionRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.MeasureResponse;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.MeasuresRequest;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos.SubmissionRequest;
import com.labsphere.calibration.application.CalibrationPage;
import com.labsphere.calibration.application.CalibrationService;
import com.labsphere.calibration.application.CalibrationStore;
import com.labsphere.calibration.application.Searches.CalibrationSearch;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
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
@RequestMapping("/api/v1/calibrations")
public class CalibrationController {
  private final CalibrationService service;

  public CalibrationController(CalibrationService service) {
    this.service = service;
  }

  @GetMapping
  public CalibrationPage<CalibrationResponse> search(
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(required = false) CalibrationStatus status,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    var result =
        service.search(
            new CalibrationSearch(pole, equipmentId, status, page, size), actor(authentication));
    return new CalibrationPage<>(
        result.items().stream().map(CalibrationResponse::from).toList(),
        result.total(),
        result.page(),
        result.size());
  }

  @GetMapping("/{id}")
  public ResponseEntity<CalibrationResponse> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return respond(service.get(id, actor(authentication)));
  }

  @PostMapping
  public ResponseEntity<CalibrationResponse> create(
      @Valid @RequestBody CalibrationRequest request, JwtAuthenticationToken authentication) {
    Calibration created =
        service.create(
            request.equipmentId(),
            new CalibrationStore.Draft(
                request.planId(),
                request.standardId(),
                request.calibrationType(),
                request.calibrationDate(),
                request.remarks()),
            actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/calibrations/" + created.id()))
        .eTag(Long.toString(created.version()))
        .body(CalibrationResponse.from(created));
  }

  @GetMapping("/{id}/measures")
  public List<MeasureResponse> measures(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return service.measures(id, actor(authentication)).stream().map(MeasureResponse::from).toList();
  }

  /** Replaces the whole measure set while the calibration is a draft. */
  @PutMapping("/{id}/measures")
  public ResponseEntity<CalibrationResponse> recordMeasures(
      @PathVariable @Positive long id,
      @Valid @RequestBody MeasuresRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(
        service.recordMeasures(
            id,
            request.domain(),
            request.globalUncertainty(),
            version(ifMatch),
            actor(authentication)));
  }

  @PostMapping("/{id}/submission")
  public ResponseEntity<CalibrationResponse> submit(
      @PathVariable @Positive long id,
      @Valid @RequestBody SubmissionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(
        service.submit(
            id, request.certificateDocumentId(), version(ifMatch), actor(authentication)));
  }

  @PostMapping("/{id}/decision")
  public ResponseEntity<CalibrationResponse> decide(
      @PathVariable @Positive long id,
      @Valid @RequestBody DecisionRequest request,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(service.decide(id, request.decision(), version(ifMatch), actor(authentication)));
  }

  @GetMapping("/{id}/signature")
  public CalibrationService.SignatureCheck signature(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return service.verifySignature(id, actor(authentication));
  }

  private static ResponseEntity<CalibrationResponse> respond(Calibration item) {
    return ResponseEntity.ok()
        .eTag(Long.toString(item.version()))
        .body(CalibrationResponse.from(item));
  }

  @GetMapping("/{id}/certificate")
  public com.labsphere.calibration.application.CertificateDocuments.Proof certificate(
      @PathVariable long id, JwtAuthenticationToken authentication) {
    return service.certificate(id, actor(authentication));
  }
}
