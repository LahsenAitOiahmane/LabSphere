package com.labsphere.equipment.adapter.in.web;

import com.labsphere.equipment.application.EquipmentService;
import com.labsphere.equipment.application.EquipmentStore;
import com.labsphere.equipment.domain.EquipmentException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/equipment-references/{catalog}")
public class ReferenceController {
  public record ReferenceRequest(@NotBlank String code, @NotBlank String name) {}

  private final EquipmentService service;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification =
          "The controller intentionally delegates to the shared Spring transaction proxy; it never exposes or reconfigures it.")
  public ReferenceController(EquipmentService service) {
    this.service = service;
  }

  @GetMapping
  public List<EquipmentStore.Reference> list(
      @PathVariable String catalog,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "100") int size,
      JwtAuthenticationToken authentication) {
    return service.references(
        catalog(catalog), EquipmentPrincipal.actor(authentication), page, size);
  }

  @PostMapping
  public ResponseEntity<EquipmentStore.Reference> create(
      @PathVariable String catalog,
      @Valid @RequestBody ReferenceRequest request,
      JwtAuthenticationToken authentication) {
    var result =
        service.addReference(
            catalog(catalog),
            request.code(),
            request.name(),
            EquipmentPrincipal.actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/equipment-references/" + catalog))
        .body(result);
  }

  private static EquipmentStore.Catalog catalog(String value) {
    return switch (value) {
      case "poles" -> EquipmentStore.Catalog.POLES;
      case "types" -> EquipmentStore.Catalog.TYPES;
      default ->
          throw new EquipmentException(
              EquipmentException.Kind.INVALID_INPUT, "Référentiel inconnu.");
    };
  }
}
