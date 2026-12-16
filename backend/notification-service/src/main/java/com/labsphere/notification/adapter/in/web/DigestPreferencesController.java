package com.labsphere.notification.adapter.in.web;

import com.labsphere.notification.application.WeeklyDigestService;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class DigestPreferencesController {
  public record Preference(@NotNull Boolean weeklyDigest) {}

  private final WeeklyDigestService service;

  public DigestPreferencesController(WeeklyDigestService service) {
    this.service = service;
  }

  @GetMapping("/api/v1/notification-preferences/digest")
  public Preference get(JwtAuthenticationToken jwt) {
    return new Preference(service.preference(NotificationPrincipal.actor(jwt)));
  }

  @PutMapping("/api/v1/notification-preferences/digest")
  public Preference update(@Valid @RequestBody Preference preference, JwtAuthenticationToken jwt) {
    return new Preference(
        service.preference(preference.weeklyDigest(), NotificationPrincipal.actor(jwt)));
  }
}
