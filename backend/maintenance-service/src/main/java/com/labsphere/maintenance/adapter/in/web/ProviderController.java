package com.labsphere.maintenance.adapter.in.web;

import static com.labsphere.maintenance.adapter.in.web.MaintenancePrincipal.actor;

import com.labsphere.maintenance.application.ProviderService;
import com.labsphere.maintenance.domain.Provider;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/maintenance-providers")
public class ProviderController {
  public record ProviderRequest(
      @NotBlank @Size(max = 150) String name,
      @Size(max = 120) String contact,
      @Size(max = 160) String email,
      @Size(max = 40) String phone,
      @Size(max = 80) String contractRef,
      LocalDate contractEnd) {}

  private final ProviderService service;

  public ProviderController(ProviderService service) {
    this.service = service;
  }

  @GetMapping
  public List<Provider> list(
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int size,
      JwtAuthenticationToken authentication) {
    return service.list(page, size, actor(authentication));
  }

  @GetMapping("/{id}")
  public Provider get(@PathVariable long id, JwtAuthenticationToken authentication) {
    return service.get(id, actor(authentication));
  }

  @PostMapping
  public ResponseEntity<Provider> create(
      @Valid @RequestBody ProviderRequest request, JwtAuthenticationToken authentication) {
    Provider created =
        service.create(
            new Provider(
                0,
                request.name(),
                request.contact(),
                request.email(),
                request.phone(),
                request.contractRef(),
                request.contractEnd(),
                true),
            actor(authentication));
    return ResponseEntity.created(URI.create("/api/v1/maintenance-providers/" + created.id()))
        .body(created);
  }
}
