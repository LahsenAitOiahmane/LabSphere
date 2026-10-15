package com.labsphere.platform.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

class AudienceValidatorTest {
  @Test
  void acceptsExpectedAudienceAndRejectsOthers() {
    AudienceValidator validator = new AudienceValidator("labsphere-api");
    assertThat(validator.validate(token(List.of("labsphere-api"), Map.of())).hasErrors()).isFalse();
    assertThat(validator.validate(token(List.of("another-api"), Map.of())).hasErrors()).isTrue();
    assertThat(validator.validate(token(List.of(), Map.of())).hasErrors()).isTrue();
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
        .containsExactly("ROLE_QUALITE");
    assertThat(converter.convert(token(List.of(), Map.of())).getAuthorities()).isEmpty();
    assertThat(converter.convert(token(List.of(), Map.of("roles", "invalid"))).getAuthorities())
        .isEmpty();
    Jwt withoutRealm =
        Jwt.withTokenValue("synthetic").header("alg", "RS256").subject("test").build();
    assertThat(converter.convert(withoutRealm).getAuthorities()).isEmpty();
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
