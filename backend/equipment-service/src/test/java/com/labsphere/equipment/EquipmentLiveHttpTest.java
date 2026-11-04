package com.labsphere.equipment;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.application.EquipmentService;
import com.labsphere.equipment.application.EquipmentStore;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.ObjectMapper;

/** Real HTTP, real JWT signatures/JWKS and real PostgreSQL; no mocked security decoder. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class EquipmentLiveHttpTest extends PostgresFixture {
  private static final RSAKey KEY = key();
  private static final HttpServer JWKS = jwks();
  private static final String ISSUER =
      "http://localhost:" + JWKS.getAddress().getPort() + "/test-realm";
  @Autowired private TestRestTemplate http;
  @Autowired private ObjectMapper json;
  @Autowired private EquipmentService service;

  @DynamicPropertySource
  static void identity(DynamicPropertyRegistry properties) {
    properties.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
    properties.add(
        "OIDC_JWK_SET_URI", () -> "http://127.0.0.1:" + JWKS.getAddress().getPort() + "/keys");
  }

  @AfterAll
  static void stopIdentityFixture() {
    JWKS.stop(0);
  }

  @Test
  void authenticatesRealSignedRequestsAndRejectsInvalidAudienceAndScope() {
    var director = new EquipmentActor("http-director", Set.of("DIRECTEUR"), Set.of());
    service.addReference(EquipmentStore.Catalog.POLES, "HTTP", "HTTP fixture", director);
    service.addReference(EquipmentStore.Catalog.TYPES, "HTTP", "HTTP fixture", director);
    HttpHeaders headers = headers("DIRECTEUR", "labsphere-api", List.of());
    headers.set("Idempotency-Key", UUID.randomUUID().toString());
    var response =
        http.exchange(
            "/api/v1/equipments",
            HttpMethod.POST,
            new HttpEntity<>(
                Map.of(
                    "name",
                    "Appareil HTTP",
                    "pole",
                    "HTTP",
                    "type",
                    "HTTP",
                    "status",
                    "FONCTIONNEL"),
                headers),
            String.class);
    assertThat(response.getStatusCode().value()).isEqualTo(201);
    assertThat(json.readTree(response.getBody()).get("code").asText())
        .isEqualTo("CAC-HTTP-HTTP-001");
    String location = response.getHeaders().getLocation().toString();
    assertThat(
            http.exchange(
                    location,
                    HttpMethod.GET,
                    new HttpEntity<>(headers("TECHNICIEN", "labsphere-api", List.of("HTTP"))),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(200);
    assertThat(
            http.exchange(
                    location,
                    HttpMethod.GET,
                    new HttpEntity<>(headers("TECHNICIEN", "labsphere-api", List.of("AUTRE"))),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(404);
    assertThat(
            http.exchange(
                    location,
                    HttpMethod.GET,
                    new HttpEntity<>(headers("DIRECTEUR", "wrong-audience", List.of())),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(401);
    HttpHeaders invalid = new HttpHeaders();
    invalid.setBearerAuth("invalid-token");
    assertThat(
            http.exchange(location, HttpMethod.GET, new HttpEntity<>(invalid), String.class)
                .getStatusCode()
                .value())
        .isEqualTo(401);
  }

  private HttpHeaders headers(String role, String audience, List<String> poles) {
    Instant now = Instant.now();
    var claims =
        JwtClaimsSet.builder()
            .issuer(ISSUER)
            .subject("http-director")
            .audience(List.of(audience))
            .issuedAt(now)
            .expiresAt(now.plusSeconds(120))
            .claim("realm_access", Map.of("roles", List.of(role)))
            .claim("pole_codes", poles)
            .build();
    var encoder = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(KEY)));
    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_JSON);
    headers.setBearerAuth(encoder.encode(JwtEncoderParameters.from(claims)).getTokenValue());
    return headers;
  }

  private static RSAKey key() {
    try {
      return new RSAKeyGenerator(2048).keyID("disposable-test-key").generate();
    } catch (JOSEException error) {
      throw new IllegalStateException(error);
    }
  }

  private static HttpServer jwks() {
    try {
      HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext(
          "/keys",
          exchange -> {
            byte[] bytes =
                new JWKSet(KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            try (var body = exchange.getResponseBody()) {
              body.write(bytes);
            }
          });
      server.start();
      return server;
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }
}
