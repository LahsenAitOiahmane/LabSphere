package com.labsphere.platform.security;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootTest(classes = HttpSecurityTest.TestApplication.class)
@AutoConfigureMockMvc
class HttpSecurityTest {
  @Autowired private MockMvc mvc;
  @MockitoBean private JwtDecoder decoder;

  @Test
  void rejectsAnonymousApiCalls() throws Exception {
    mvc.perform(get("/api/v1/test")).andExpect(status().isUnauthorized());
  }

  @Test
  void rejectsAuthenticatedTokensWithoutRecognizedRole() throws Exception {
    mvc.perform(get("/api/v1/test").with(jwt())).andExpect(status().isForbidden());
  }

  @Test
  void permitsRecognizedRole() throws Exception {
    mvc.perform(
            get("/api/v1/test").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_QUALITE"))))
        .andExpect(status().isOk());
  }

  @Test
  void bearerFactorAloneDoesNotGrantDomainAccess() throws Exception {
    when(decoder.decode("synthetic"))
        .thenReturn(Jwt.withTokenValue("synthetic").header("alg", "RS256").subject("test").build());
    mvc.perform(get("/api/v1/test").header("Authorization", "Bearer synthetic"))
        .andExpect(status().isForbidden());
  }

  @Test
  void bearerClaimsStillMapKnownRealmRoles() throws Exception {
    when(decoder.decode("synthetic"))
        .thenReturn(
            Jwt.withTokenValue("synthetic")
                .header("alg", "RS256")
                .subject("test")
                .claim("realm_access", Map.of("roles", List.of("QUALITE")))
                .build());
    mvc.perform(get("/api/v1/test").header("Authorization", "Bearer synthetic"))
        .andExpect(status().isOk());
  }

  @SpringBootConfiguration
  @EnableAutoConfiguration
  @Import({PlatformSecurityConfiguration.class, TestEndpoint.class})
  static class TestApplication {}

  @RestController
  static class TestEndpoint {
    @GetMapping("/api/v1/test")
    String test() {
      return "synthetic";
    }
  }
}
