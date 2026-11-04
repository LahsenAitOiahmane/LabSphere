package com.labsphere.equipment.adapter.in.web;

import com.labsphere.equipment.application.EquipmentPage;
import com.labsphere.equipment.application.EquipmentSearch;
import com.labsphere.equipment.application.EquipmentService;
import com.labsphere.equipment.domain.EquipmentException;
import com.labsphere.equipment.domain.EquipmentStatus;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/equipments")
public class EquipmentController {
  private final EquipmentService service;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification =
          "The controller intentionally delegates to the shared Spring transaction proxy; it never exposes or reconfigures it.")
  public EquipmentController(EquipmentService service) {
    this.service = service;
  }

  @GetMapping
  public EquipmentPage<EquipmentResponse> search(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(required = false) String pole,
      @RequestParam(required = false) String type,
      @RequestParam(required = false) EquipmentStatus status,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "10") int size,
      @RequestParam(defaultValue = "false") boolean archived,
      JwtAuthenticationToken authentication) {
    var actor = EquipmentPrincipal.actor(authentication);
    var result =
        service.search(new EquipmentSearch(q, pole, type, status, page, size, archived), actor);
    return new EquipmentPage<>(
        result.items().stream().map(item -> EquipmentResponse.from(item, actor)).toList(),
        result.total(),
        result.page(),
        result.size());
  }

  @GetMapping("/{id}")
  public ResponseEntity<EquipmentResponse> get(
      @PathVariable @Positive long id, JwtAuthenticationToken authentication) {
    var actor = EquipmentPrincipal.actor(authentication);
    var item = service.get(id, actor);
    return ResponseEntity.ok()
        .eTag(Long.toString(item.version()))
        .body(EquipmentResponse.from(item, actor));
  }

  @PostMapping
  public ResponseEntity<EquipmentResponse> create(
      @Valid @RequestBody EquipmentRequest request,
      @RequestHeader("Idempotency-Key") UUID requestKey,
      JwtAuthenticationToken authentication) {
    var actor = EquipmentPrincipal.actor(authentication);
    var item = service.create(request.details(), requestKey, actor);
    return ResponseEntity.created(URI.create("/api/v1/equipments/" + item.id()))
        .eTag(Long.toString(item.version()))
        .body(EquipmentResponse.from(item, actor));
  }

  @PutMapping("/{id}")
  public ResponseEntity<EquipmentResponse> update(
      @PathVariable @Positive long id,
      @Valid @RequestBody EquipmentRequest request,
      @RequestHeader("If-Match") String version,
      JwtAuthenticationToken authentication) {
    var actor = EquipmentPrincipal.actor(authentication);
    var item = service.update(id, request.details(), parseVersion(version), actor);
    return ResponseEntity.ok()
        .eTag(Long.toString(item.version()))
        .body(EquipmentResponse.from(item, actor));
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<Void> archive(
      @PathVariable @Positive long id,
      @RequestHeader("If-Match") String version,
      JwtAuthenticationToken authentication) {
    service.archive(id, parseVersion(version), EquipmentPrincipal.actor(authentication));
    return ResponseEntity.noContent().build();
  }

  static long parseVersion(String version) {
    if (version != null && version.matches("\"[0-9]{1,18}\"")) {
      return Long.parseLong(version.substring(1, version.length() - 1));
    }
    throw new EquipmentException(
        EquipmentException.Kind.INVALID_INPUT,
        "If-Match doit contenir l’ETag numérique de la fiche.");
  }
}
