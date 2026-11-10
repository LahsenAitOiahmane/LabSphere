package com.labsphere.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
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
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * End-to-end authentication through the gateway with NO mocked decoder: a token signed with a real
 * RSA key is verified against a JWKS endpoint (as Keycloak publishes it), its issuer, audience,
 * expiry and realm role are enforced, and only then is the call relayed — with the caller's token
 * forwarded so each service re-validates it.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class AuthenticatedGatewayTest {
  private static final String ISSUER = "https://labsphere.test/auth/realms/cac";
  private static final RSAKey KEY = key("realm-key");
  private static final RSAKey FOREIGN_KEY = key("realm-key");
  private static final AtomicReference<String> FORWARDED = new AtomicReference<>();
  private static final HttpServer KEYCLOAK = jwks();
  private static final HttpServer MAINTENANCE = service();
  @Autowired private TestRestTemplate http;

  private static RSAKey key(String id) {
    try {
      return new RSAKeyGenerator(2048).keyID(id).generate();
    } catch (JOSEException error) {
      throw new IllegalStateException(error);
    }
  }

  private static HttpServer jwks() {
    return serve(
        "/realms/cac/protocol/openid-connect/certs",
        new JWKSet(KEY.toPublicJWK()).toString(),
        null);
  }

  private static HttpServer service() {
    return serve("/api/v1/", "{\"items\":[],\"total\":0}", FORWARDED);
  }

  private static HttpServer serve(String path, String body, AtomicReference<String> record) {
    try {
      var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext(
          path,
          exchange -> {
            if (record != null)
              record.set(
                  exchange.getRequestURI()
                      + " "
                      + exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            try (var output = exchange.getResponseBody()) {
              output.write(bytes);
            }
          });
      server.start();
      return server;
    } catch (java.io.IOException error) {
      throw new java.io.UncheckedIOException(error);
    }
  }

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry properties) {
    properties.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> ISSUER);
    properties.add(
        "OIDC_JWK_SET_URI",
        () ->
            "http://127.0.0.1:"
                + KEYCLOAK.getAddress().getPort()
                + "/realms/cac/protocol/openid-connect/certs");
    properties.add(
        "MAINTENANCE_SERVICE_URL", () -> "http://127.0.0.1:" + MAINTENANCE.getAddress().getPort());
    // The same recording stub stands in for stock-service.
    properties.add(
        "STOCK_SERVICE_URL", () -> "http://127.0.0.1:" + MAINTENANCE.getAddress().getPort());
  }

  @AfterAll
  static void stop() {
    KEYCLOAK.stop(0);
    MAINTENANCE.stop(0);
  }

  @Test
  void aValidKeycloakTokenIsVerifiedAndRelayedWithTheCallersIdentity() throws Exception {
    String token = token(KEY, ISSUER, "labsphere-api", 300, List.of("RESPONSABLE_POLE"));
    ResponseEntity<String> response = get(token);
    assertThat(response.getStatusCode().value()).isEqualTo(200);
    assertThat(response.getBody()).isEqualTo("{\"items\":[],\"total\":0}");
    assertThat(FORWARDED.get()).isEqualTo("/api/v1/interventions?mine=true Bearer " + token);
  }

  @Test
  void forgedExpiredForeignOrUnauthorisedTokensNeverReachTheService() throws Exception {
    FORWARDED.set(null);
    Map<String, String> rejected =
        Map.of(
            "foreign signature",
                token(FOREIGN_KEY, ISSUER, "labsphere-api", 300, List.of("DIRECTEUR")),
            "wrong issuer",
                token(
                    KEY,
                    "https://evil.test/realms/cac",
                    "labsphere-api",
                    300,
                    List.of("DIRECTEUR")),
            "wrong audience", token(KEY, ISSUER, "another-api", 300, List.of("DIRECTEUR")),
            "expired", token(KEY, ISSUER, "labsphere-api", -600, List.of("DIRECTEUR")),
            "garbage", "not.a.jwt");
    rejected.forEach(
        (reason, token) ->
            assertThat(get(token).getStatusCode().value()).as(reason).isEqualTo(401));
    assertThat(
            get(token(KEY, ISSUER, "labsphere-api", 300, List.of("UNKNOWN_ROLE")))
                .getStatusCode()
                .value())
        .as("authenticated but without a platform role")
        .isEqualTo(403);
    assertThat(FORWARDED.get()).isNull();
  }

  @Test
  void aTechnicianCannotSubmitAForgedMaintenanceEventThroughTheGateway() throws Exception {
    String technician = token(KEY, ISSUER, "labsphere-api", 300, List.of("TECHNICIEN"));
    String forged =
        "{\"eventId\":\"6f1c2f4e-8a3b-4c55-9d1e-2b7a1c0d9e11\",\"interventionId\":77,"
            + "\"productId\":7,\"quantity\":5}";
    FORWARDED.set(null);
    for (String path :
        List.of(
            "/api/v1/stock-events/piece-used",
            "/api/v1/stock-events/piece-used/",
            "/api/v1/stock-events/PIECE-USED",
            "/api/v1/stock-events/piece-used;x=1")) {
      assertThat(post(technician, path, forged).getStatusCode().is4xxClientError())
          .as(path)
          .isTrue();
    }
    assertThat(FORWARDED.get()).as("forged event must never reach stock-service").isNull();

    // Manual stock consumption stays available to the same technician.
    var manual = post(technician, "/api/v1/stock-products/7/consumptions", "{\"quantity\":1}");
    assertThat(manual.getStatusCode().value()).isEqualTo(200);
    assertThat(FORWARDED.get())
        .isEqualTo("/api/v1/stock-products/7/consumptions Bearer " + technician);
  }

  private ResponseEntity<String> post(String token, String path, String body) {
    var headers = new HttpHeaders();
    headers.setBearerAuth(token);
    headers.setContentType(MediaType.APPLICATION_JSON);
    headers.set("Idempotency-Key", UUID.randomUUID().toString());
    return http.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), String.class);
  }

  private ResponseEntity<String> get(String token) {
    var headers = new HttpHeaders();
    headers.setBearerAuth(token);
    return http.exchange(
        "/api/v1/interventions?mine=true", HttpMethod.GET, new HttpEntity<>(headers), String.class);
  }

  private static String token(
      RSAKey key, String issuer, String audience, long lifetimeSeconds, List<String> roles)
      throws JOSEException {
    Instant now = Instant.now();
    var claims =
        new JWTClaimsSet.Builder()
            .issuer(issuer)
            .audience(audience)
            .subject("synthetic-user")
            .issueTime(Date.from(now.minusSeconds(Math.max(0, -lifetimeSeconds) + 60)))
            .expirationTime(Date.from(now.plusSeconds(lifetimeSeconds)))
            .claim("realm_access", Map.of("roles", roles))
            .claim("pole_codes", List.of("CHIM"))
            .build();
    var jwt =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).build(), claims);
    jwt.sign(new RSASSASigner(key));
    return jwt.serialize();
  }
}
