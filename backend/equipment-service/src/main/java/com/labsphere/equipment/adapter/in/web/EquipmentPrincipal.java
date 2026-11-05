package com.labsphere.equipment.adapter.in.web;

import com.labsphere.equipment.application.EquipmentActor;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

final class EquipmentPrincipal {
  private EquipmentPrincipal() {}

  static EquipmentActor actor(JwtAuthenticationToken token) {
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
    return new EquipmentActor(token.getToken().getSubject(), roles, poles);
  }
}
