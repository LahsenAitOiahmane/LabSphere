package com.labsphere.notification.adapter.in.web;

import static com.labsphere.notification.adapter.in.web.NotificationPrincipal.actor;
import static com.labsphere.notification.adapter.in.web.NotificationPrincipal.version;

import com.labsphere.notification.adapter.in.web.NotificationDtos.AlertPage;
import com.labsphere.notification.adapter.in.web.NotificationDtos.AlertResponse;
import com.labsphere.notification.adapter.in.web.NotificationDtos.PreferencesRequest;
import com.labsphere.notification.adapter.in.web.NotificationDtos.PreferencesResponse;
import com.labsphere.notification.application.AlertService;
import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** In-app alerts and e-mail preferences (SCRUM-94). Events arrive internally, never over HTTP. */
@RestController
public class AlertController {
  private final AlertService alerts;

  public AlertController(AlertService alerts) {
    this.alerts = alerts;
  }

  @GetMapping("/api/v1/alerts")
  public AlertPage search(
      @RequestParam(required = false) AlertStatus status,
      @RequestParam(required = false) AlertLevel level,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken authentication) {
    var found = alerts.search(status, level, page, size, actor(authentication));
    return new AlertPage(
        found.items().stream().map(AlertResponse::from).toList(),
        found.total(),
        found.page(),
        found.size());
  }

  @GetMapping("/api/v1/alerts/{id}")
  public ResponseEntity<AlertResponse> get(
      @PathVariable long id, JwtAuthenticationToken authentication) {
    return respond(alerts.get(id, actor(authentication)));
  }

  @PostMapping("/api/v1/alerts/{id}/acknowledgement")
  public ResponseEntity<AlertResponse> acknowledge(
      @PathVariable long id,
      @RequestHeader("If-Match") String ifMatch,
      JwtAuthenticationToken authentication) {
    return respond(alerts.acknowledge(id, version(ifMatch), actor(authentication)));
  }

  @GetMapping("/api/v1/notification-preferences")
  public PreferencesResponse preferences(JwtAuthenticationToken authentication) {
    var preferences = alerts.preferences(actor(authentication));
    return new PreferencesResponse(preferences.email(), preferences.address());
  }

  @PutMapping("/api/v1/notification-preferences")
  public PreferencesResponse updatePreferences(
      @Valid @RequestBody PreferencesRequest request, JwtAuthenticationToken authentication) {
    var preferences = alerts.updatePreferences(request.email(), actor(authentication));
    return new PreferencesResponse(preferences.email(), preferences.address());
  }

  private static ResponseEntity<AlertResponse> respond(Alert alert) {
    return ResponseEntity.ok().eTag(Long.toString(alert.version())).body(AlertResponse.from(alert));
  }
}
