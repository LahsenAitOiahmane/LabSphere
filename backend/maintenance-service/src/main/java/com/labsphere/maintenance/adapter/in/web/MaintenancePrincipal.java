package com.labsphere.maintenance.adapter.in.web;

import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.domain.MaintenanceException;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

final class MaintenancePrincipal {
  private MaintenancePrincipal() {}

  static MaintenanceActor actor(JwtAuthenticationToken token) {
    Set<String> roles =
        token.getAuthorities().stream()
            .map(authority -> authority.getAuthority())
            .filter(value -> value.startsWith("ROLE_"))
            .map(value -> value.substring(5))
            .collect(Collectors.toSet());
    Object claim = token.getToken().getClaim("pole_codes");
    Set<String> poles =
        claim instanceof Collection<?> values
            ? values.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .filter(value -> value.matches("[A-Z0-9]{1,10}"))
                .collect(Collectors.toSet())
            : Set.of();
    return new MaintenanceActor(token.getToken().getSubject(), roles, poles);
  }

  /** Parses a strong numeric ETag such as {@code "3"} from If-Match. */
  static long version(String ifMatch) {
    if (ifMatch != null && ifMatch.matches("\"[0-9]{1,18}\"")) {
      return Long.parseLong(ifMatch.substring(1, ifMatch.length() - 1));
    }
    throw MaintenanceException.invalid("If-Match doit contenir l’ETag numérique de la fiche.");
  }
}
