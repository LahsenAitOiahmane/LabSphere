package com.labsphere.calibration.adapter.in.web;

import com.labsphere.calibration.application.CalibrationActor;
import com.labsphere.calibration.domain.CalibrationException;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

final class CalibrationPrincipal {
  private CalibrationPrincipal() {}

  static CalibrationActor actor(JwtAuthenticationToken token) {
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
    return new CalibrationActor(token.getToken().getSubject(), roles, poles);
  }

  /** Parses a strong numeric ETag such as {@code "3"} from If-Match. */
  static long version(String ifMatch) {
    if (ifMatch != null && ifMatch.matches("\"[0-9]{1,18}\"")) {
      return Long.parseLong(ifMatch.substring(1, ifMatch.length() - 1));
    }
    throw CalibrationException.invalid("If-Match doit contenir l’ETag numérique de la fiche.");
  }
}
