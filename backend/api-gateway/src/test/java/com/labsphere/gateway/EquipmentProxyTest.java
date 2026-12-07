package com.labsphere.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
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
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class EquipmentProxyTest {
  private static final AtomicReference<String> RECEIVED = new AtomicReference<>();
  private static final AtomicReference<Integer> RECEIVED_PORT = new AtomicReference<>();
  private static final HttpServer UPSTREAM = start();
  private static final HttpServer MAINTENANCE = start();
  private static final HttpServer CALIBRATION = start();
  @Autowired private TestRestTemplate http;
  @MockitoBean private JwtDecoder decoder;

  private static HttpServer start() {
    try {
      var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext(
          "/api/v1/",
          exchange -> {
            RECEIVED_PORT.set(exchange.getLocalAddress().getPort());
            RECEIVED.set(
                exchange.getRequestMethod()
                    + " "
                    + exchange.getRequestURI()
                    + " "
                    + exchange.getRequestHeaders().getFirst("Authorization")
                    + " "
                    + exchange.getRequestHeaders().getFirst("If-Match")
                    + " "
                    + exchange.getRequestHeaders().getFirst("Idempotency-Key")
                    + " "
                    + exchange.getRequestHeaders().getFirst("Cookie")
                    + " "
                    + new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            int status = "DELETE".equals(exchange.getRequestMethod()) ? 204 : 201;
            String query = exchange.getRequestURI().getQuery();
            if ("error".equals(query)) status = 409;
            if ("redirect".equals(query)) status = 302;
            byte[] body =
                "large".equals(query)
                    ? new byte[2097153]
                    : "{\"id\":1}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("ETag", "\"7\"");
            exchange.getResponseHeaders().set("Location", "/api/v1/equipments/1");
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.getResponseHeaders().set("Set-Cookie", "must-not-relay=true");
            exchange.sendResponseHeaders(status, status == 204 ? -1 : body.length);
            try (var output = exchange.getResponseBody()) {
              if (status != 204) output.write(body);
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
    properties.add(
        "EQUIPMENT_SERVICE_URL", () -> "http://127.0.0.1:" + UPSTREAM.getAddress().getPort());
    properties.add(
        "MAINTENANCE_SERVICE_URL", () -> "http://127.0.0.1:" + MAINTENANCE.getAddress().getPort());
    properties.add(
        "CALIBRATION_SERVICE_URL", () -> "http://127.0.0.1:" + CALIBRATION.getAddress().getPort());
  }

  @AfterAll
  static void stop() {
    UPSTREAM.stop(0);
    MAINTENANCE.stop(0);
    CALIBRATION.stop(0);
  }

  private HttpHeaders headers() {
    when(decoder.decode("test-token"))
        .thenReturn(
            Jwt.withTokenValue("test-token")
                .header("alg", "RS256")
                .subject("director")
                .claim("realm_access", Map.of("roles", List.of("DIRECTEUR")))
                .build());
    var headers = new HttpHeaders();
    headers.setBearerAuth("test-token");
    headers.set("If-Match", "\"7\"");
    headers.set("Idempotency-Key", "test-key");
    headers.set("Cookie", "private=true");
    headers.set("Content-Type", "application/json");
    return headers;
  }

  @Test
  void relaysAllowedRoutesMethodsQueryBodyAndConcurrencyHeadersOnly() {
    for (String path :
        List.of(
            "equipments",
            "equipments/1",
            "equipment-references/poles",
            "equipment-references/types")) {
      for (var method : List.of(HttpMethod.GET, HttpMethod.POST, HttpMethod.PUT)) {
        var response =
            http.exchange(
                "/api/v1/" + path + "?q=raman",
                method,
                new HttpEntity<>(method == HttpMethod.GET ? null : "{}", headers()),
                String.class);
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        assertThat(response.getHeaders().getETag()).isEqualTo("\"7\"");
        assertThat(response.getHeaders().getLocation().toString())
            .isEqualTo("/api/v1/equipments/1");
        assertThat(response.getHeaders().getCacheControl()).isEqualTo("no-store");
        assertThat(response.getHeaders().containsHeader("Set-Cookie")).isFalse();
        assertThat(RECEIVED.get())
            .contains(
                method + " /api/v1/" + path + "?q=raman Bearer test-token \"7\" test-key null");
        assertThat(response.getBody()).isEqualTo("{\"id\":1}");
      }
    }
    assertThat(
            http.exchange(
                    "/api/v1/equipments/1",
                    HttpMethod.DELETE,
                    new HttpEntity<>(headers()),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(204);
  }

  @Test
  void preservesErrorsAndDoesNotFollowRedirectsOrRelayOversizedBodies() {
    for (var entry : Map.of("error", 409, "redirect", 502, "large", 502).entrySet()) {
      assertThat(
              http.exchange(
                      "/api/v1/equipments?" + entry.getKey(),
                      HttpMethod.GET,
                      new HttpEntity<>(headers()),
                      String.class)
                  .getStatusCode()
                  .value())
          .isEqualTo(entry.getValue());
    }
    assertThat(
            http.exchange(
                    "/api/v1/equipments",
                    HttpMethod.POST,
                    new HttpEntity<>("x".repeat(65537), headers()),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(413);
  }

  @Test
  void requiresAuthenticationAndRejectsUnmappedPaths() {
    assertThat(http.getForEntity("/api/v1/equipments", String.class).getStatusCode().value())
        .isEqualTo(401);
    assertThat(
            http.exchange(
                    "/api/v1/equipment-references/unknown",
                    HttpMethod.GET,
                    new HttpEntity<>(headers()),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(404);
  }

  @Test
  void forwardsDomainRequestsOnlyToTheirConfiguredOrigins() {
    for (var entry :
        Map.of(
                "interventions/1/resolution", MAINTENANCE,
                "maintenance-plans", MAINTENANCE,
                "calibrations/1/decision", CALIBRATION,
                "non-conformities/1/actions/2/completion", CALIBRATION)
            .entrySet()) {
      var path = "/api/v1/" + entry.getKey();
      var response =
          http.exchange(path, HttpMethod.POST, new HttpEntity<>("{}", headers()), String.class);
      assertThat(response.getStatusCode().value()).isEqualTo(201);
      assertThat(response.getHeaders().getETag()).isEqualTo("\"7\"");
      assertThat(RECEIVED_PORT.get()).isEqualTo(entry.getValue().getAddress().getPort());
      assertThat(RECEIVED.get())
          .contains("POST " + path + " Bearer test-token \"7\" test-key null {}");
    }
    RECEIVED_PORT.set(null);
    assertThat(http.getForEntity("/api/v1/calibrations", String.class).getStatusCode().value())
        .isEqualTo(401);
    assertThat(
            http.exchange(
                    "/api/v1/interventions/1/internal",
                    HttpMethod.GET,
                    new HttpEntity<>(headers()),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(404);
    assertThat(RECEIVED_PORT.get()).isNull();
  }

  @Test
  void allowsCalibrationMeasurementBatchesAboveTheOrdinaryLimit() {
    var path = "/api/v1/calibrations/1/measures";
    var measurement =
        "{\"parameter\":\""
            + "測".repeat(120)
            + "\",\"referenceValue\":1,\"measuredValue\":1,\"tolerance\":1}";
    var batch =
        "{\"measures\":["
            + String.join(",", java.util.Collections.nCopies(200, measurement))
            + "]}";
    assertThat(batch.getBytes(StandardCharsets.UTF_8).length).isGreaterThan(65536);
    assertThat(
            http.exchange(path, HttpMethod.PUT, new HttpEntity<>(batch, headers()), String.class)
                .getStatusCode()
                .value())
        .isEqualTo(201);
    assertThat(RECEIVED_PORT.get()).isEqualTo(CALIBRATION.getAddress().getPort());
    assertThat(RECEIVED.get()).endsWith(batch);
    assertThat(
            http.exchange(
                    path,
                    HttpMethod.PUT,
                    new HttpEntity<>("x".repeat(262145), headers()),
                    String.class)
                .getStatusCode()
                .value())
        .isEqualTo(413);
  }

  @Test
  void rejectsUnsafeOriginsAndReturnsBadGatewayForUnavailableService() {
    for (String origin :
        List.of(
            "file:///tmp",
            "http://user@localhost",
            "http://localhost/api",
            "http://localhost?q=1",
            "http://localhost#fragment")) {
      assertThatThrownBy(
              () ->
                  new DomainApiProxy(
                      origin,
                      "http://localhost:8083",
                      "http://localhost:8084",
                      "http://localhost:8085",
                      "http://localhost:8086",
                      "http://localhost:8087"))
          .isInstanceOf(IllegalArgumentException.class);
    }
    var proxy =
        new DomainApiProxy(
            "http://127.0.0.1:1/",
            "http://localhost:8083",
            "http://localhost:8084",
            "http://localhost:8085",
            "http://localhost:8086",
            "http://localhost:8087");
    var request =
        new org.springframework.mock.web.MockHttpServletRequest("GET", "/api/v1/equipments");
    assertThat(proxy.relay(request).getStatusCode().value()).isEqualTo(502);
  }
}
