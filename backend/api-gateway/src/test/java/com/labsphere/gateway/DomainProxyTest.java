package com.labsphere.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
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

/** Every documented domain route reaches exactly its own service; nothing else is relayed. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class DomainProxyTest {
  private static final Map<String, String> RECEIVED = new ConcurrentHashMap<>();
  private static final HttpServer MAINTENANCE = upstream("maintenance");
  private static final HttpServer CALIBRATION = upstream("calibration");
  private static final HttpServer STOCK = upstream("stock");
  @Autowired private TestRestTemplate http;
  @MockitoBean private JwtDecoder decoder;

  private static HttpServer upstream(String name) {
    try {
      var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext(
          "/api/v1/",
          exchange -> {
            RECEIVED.put(
                name,
                exchange.getRequestMethod()
                    + " "
                    + exchange.getRequestURI()
                    + " "
                    + exchange.getRequestHeaders().getFirst("Authorization")
                    + " "
                    + exchange.getRequestHeaders().getFirst("Idempotency-Key")
                    + " "
                    + exchange.getRequestHeaders().getFirst("Cookie"));
            byte[] body = ("{\"upstream\":\"" + name + "\"}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.getResponseHeaders().set("ETag", "\"3\"");
            exchange.getResponseHeaders().set("Set-Cookie", "must-not-relay=true");
            exchange.sendResponseHeaders(200, body.length);
            try (var output = exchange.getResponseBody()) {
              output.write(body);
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
    properties.add("MAINTENANCE_SERVICE_URL", () -> origin(MAINTENANCE));
    properties.add("CALIBRATION_SERVICE_URL", () -> origin(CALIBRATION));
    properties.add("STOCK_SERVICE_URL", () -> origin(STOCK));
  }

  private static String origin(HttpServer server) {
    return "http://127.0.0.1:" + server.getAddress().getPort();
  }

  @AfterAll
  static void stop() {
    MAINTENANCE.stop(0);
    CALIBRATION.stop(0);
    STOCK.stop(0);
  }

  private HttpHeaders headers() {
    when(decoder.decode("route-token"))
        .thenReturn(
            Jwt.withTokenValue("route-token")
                .header("alg", "RS256")
                .subject("director")
                .claim("realm_access", Map.of("roles", List.of("DIRECTEUR")))
                .build());
    var headers = new HttpHeaders();
    headers.setBearerAuth("route-token");
    headers.set("Idempotency-Key", "key-1");
    headers.set("Cookie", "private=true");
    headers.set("Content-Type", "application/json");
    return headers;
  }

  @Test
  void eachDocumentedRouteReachesItsOwnService() {
    Map<String, List<String>> routes =
        Map.of(
            "maintenance",
            List.of(
                "interventions",
                "interventions/7",
                "interventions/7/assignment",
                "interventions/7/start",
                "interventions/7/resolution",
                "interventions/7/validation",
                "interventions/7/rejection",
                "interventions/7/cancellation",
                "interventions/7/history",
                "interventions/7/parts",
                "maintenance-plans",
                "maintenance-plans/7",
                "maintenance-providers",
                "maintenance-providers/7"),
            "calibration",
            List.of(
                "calibrations",
                "calibrations/7",
                "calibrations/7/measures",
                "calibrations/7/submission",
                "calibrations/7/decision",
                "calibrations/7/signature",
                "calibration-plans",
                "calibration-plans/7",
                "calibration-standards",
                "calibration-standards/7",
                "non-conformities",
                "non-conformities/7",
                "non-conformities/7/analysis",
                "non-conformities/7/actions",
                "non-conformities/7/actions/9/completion",
                "non-conformities/7/treatment",
                "non-conformities/7/verification-request",
                "non-conformities/7/verification",
                "equipment-status/12"),
            "stock",
            List.of(
                "stock-products",
                "stock-products/7",
                "stock-products/7/lots",
                "stock-products/7/movements",
                "stock-products/7/receipts",
                "stock-products/7/consumptions",
                "stock-products/7/adjustments",
                "stock-events/piece-used",
                "stock-lots/expiring"));
    routes.forEach(
        (service, paths) -> {
          for (String path : paths) {
            for (var method : List.of(HttpMethod.GET, HttpMethod.POST)) {
              var response =
                  http.exchange(
                      "/api/v1/" + path + "?page=2",
                      method,
                      new HttpEntity<>(method == HttpMethod.GET ? null : "{}", headers()),
                      String.class);
              assertThat(response.getStatusCode().value()).as(path).isEqualTo(200);
              assertThat(response.getBody()).as(path).contains("\"upstream\":\"" + service + "\"");
              assertThat(response.getHeaders().getETag()).isEqualTo("\"3\"");
              assertThat(response.getHeaders().containsHeader("Set-Cookie")).isFalse();
              assertThat(RECEIVED.get(service))
                  .isEqualTo(method + " /api/v1/" + path + "?page=2 Bearer route-token key-1 null");
            }
          }
        });
  }

  @Test
  void unknownOrMalformedPathsAreNotRelayedAndAnonymousCallsAreRejected() {
    RECEIVED.clear();
    for (String path :
        List.of(
            "interventions/abc",
            "interventions/7/delete",
            "calibrations/7/sign",
            "non-conformities/7/actions/x/completion",
            "stock-events/other",
            "equipment-status/abc")) {
      var response =
          http.exchange(
              "/api/v1/" + path, HttpMethod.GET, new HttpEntity<>(headers()), String.class);
      assertThat(response.getStatusCode().value()).as(path).isIn(400, 404);
    }
    // Traversal is refused by the security firewall before routing; the exact error status
    // depends on how Spring renders the rejection, but it is never relayed.
    var traversal =
        http.exchange(
            "/api/v1/stock-products/7/../../admin",
            HttpMethod.GET,
            new HttpEntity<>(headers()),
            String.class);
    assertThat(traversal.getStatusCode().is4xxClientError()).isTrue();
    assertThat(RECEIVED).isEmpty();
    assertThat(http.getForEntity("/api/v1/stock-products", String.class).getStatusCode().value())
        .isEqualTo(401);
  }

  @Test
  void refusesUnsafeUpstreamConfiguration() {
    assertThatThrownBy(() -> new DomainProxy("http://user@host", "http://a", "http://b"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("MAINTENANCE_SERVICE_URL");
    assertThatThrownBy(() -> new DomainProxy("http://a", "ftp://b", "http://c"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("CALIBRATION_SERVICE_URL");
    assertThatThrownBy(() -> new DomainProxy("http://a", "http://b", "http://c/path"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("STOCK_SERVICE_URL");
  }
}
