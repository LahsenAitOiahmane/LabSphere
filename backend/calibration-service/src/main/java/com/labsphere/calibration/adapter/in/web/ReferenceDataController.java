package com.labsphere.calibration.adapter.in.web;

import static com.labsphere.calibration.adapter.in.web.CalibrationPrincipal.actor;

import com.labsphere.calibration.application.CalibrationStore;
import com.labsphere.calibration.application.StandardService;
import com.labsphere.calibration.application.StatusService;
import com.labsphere.calibration.domain.Standard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Reference standards and the computed equipment traffic light. */
@RestController
public class ReferenceDataController {
  public record StandardRequest(
      @NotBlank @Size(max = 60) String reference,
      @NotBlank @Size(max = 200) String designation,
      @Size(max = 120) String manufacturer,
      @Size(max = 80) String certificateNumber,
      @Size(max = 150) String calibrationBody,
      @NotNull LocalDate validUntil) {}

  private final StandardService standards;
  private final StatusService status;

  public ReferenceDataController(StandardService standards, StatusService status) {
    this.standards = standards;
    this.status = status;
  }

  @GetMapping("/api/v1/calibration-standards")
  public List<Standard> standards(
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int size,
      JwtAuthenticationToken authentication) {
    return standards.list(page, size, actor(authentication));
  }

  @GetMapping("/api/v1/calibration-standards/{id}")
  public Standard standard(@PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    return standards.get(id, actor(authentication));
  }

  @PostMapping("/api/v1/calibration-standards")
  public ResponseEntity<Standard> createStandard(
      @Valid @RequestBody StandardRequest request, JwtAuthenticationToken authentication) {
    Standard created =
        standards.create(
            new Standard(
                0,
                request.reference(),
                request.designation(),
                request.manufacturer(),
                request.certificateNumber(),
                request.calibrationBody(),
                request.validUntil(),
                true),
            actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/calibration-standards/" + created.id()))
        .body(created);
  }

  @GetMapping("/api/v1/equipment-status/{equipmentId}")
  public CalibrationStore.EquipmentStatus status(
      @PathVariable @Positive long equipmentId, JwtAuthenticationToken authentication) {
    return status.get(equipmentId, actor(authentication));
  }
}
