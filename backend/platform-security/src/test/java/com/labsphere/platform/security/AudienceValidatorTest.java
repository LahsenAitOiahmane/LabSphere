package com.labsphere.platform.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.FactorGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class AudienceValidatorTest {
  @Test
  void acceptsExpectedAudienceAndRejectsOthers() {
    AudienceValidator validator = new AudienceValidator("labsphere-api");
    assertThat(validator.validate(token(List.of("labsphere-api"), Map.of())).hasErrors()).isFalse();
    assertThat(validator.validate(token(List.of("another-api"), Map.of())).hasErrors()).isTrue();
    assertThat(validator.validate(token(List.of(), Map.of())).hasErrors()).isTrue();
    Jwt withoutAudience =
        Jwt.withTokenValue("synthetic").header("alg", "RS256").subject("test").build();
    assertThat(validator.validate(withoutAudience).hasErrors()).isTrue();
  }

  @Test
  void requiresAnExplicitAudience() {
    assertThatThrownBy(() -> new AudienceValidator(null))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new AudienceValidator(" "))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void mapsOnlyKnownRealmRoles() {
    var converter = PlatformSecurityConfiguration.roleConverter();
    var authentication =
        converter.convert(token(List.of(), Map.of("roles", List.of("QUALITE", "unknown", 42))));
    assertThat(authentication.getAuthorities())
        .extracting("authority")
        .containsExactlyInAnyOrder("ROLE_QUALITE", FactorGrantedAuthority.BEARER_AUTHORITY);
    assertThat(converter.convert(token(List.of(), Map.of())).getAuthorities())
        .extracting("authority")
        .containsExactly(FactorGrantedAuthority.BEARER_AUTHORITY);
    assertThat(converter.convert(token(List.of(), Map.of("roles", "invalid"))).getAuthorities())
        .extracting("authority")
        .containsExactly(FactorGrantedAuthority.BEARER_AUTHORITY);
    Jwt withoutRealm =
        Jwt.withTokenValue("synthetic").header("alg", "RS256").subject("test").build();
    assertThat(converter.convert(withoutRealm).getAuthorities())
        .extracting("authority")
        .containsExactly(FactorGrantedAuthority.BEARER_AUTHORITY);
    Jwt malformedRealm =
        Jwt.withTokenValue("synthetic")
            .header("alg", "RS256")
            .subject("test")
            .claim("realm_access", "invalid")
            .build();
    assertThat(converter.convert(malformedRealm).getAuthorities())
        .extracting("authority")
        .containsExactly(FactorGrantedAuthority.BEARER_AUTHORITY);
  }

  private static Jwt token(List<String> audiences, Map<String, Object> realm) {
    return Jwt.withTokenValue("synthetic")
        .header("alg", "RS256")
        .subject("test")
        .audience(audiences)
        .claim("realm_access", realm)
        .build();
  }
}
