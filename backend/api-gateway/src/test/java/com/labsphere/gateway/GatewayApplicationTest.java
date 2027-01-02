package com.labsphere.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class GatewayApplicationTest {
  @Autowired private TestRestTemplate client;
  @MockitoBean private JwtDecoder decoder;

  @Test
  void healthIsPublicAndApiIsProtected() {
    for (String path :
        List.of("/actuator/health", "/actuator/health/liveness", "/actuator/health/readiness")) {
      var response = client.getForEntity(path, String.class);
      assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
      assertThat(response.getBody())
          .contains("\"status\":\"UP\"")
          .doesNotContain("components", "details");
    }
    assertThat(client.getForEntity("/api/v1/not-implemented", String.class).getStatusCode())
        .isEqualTo(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void nativeShellOriginGetsScopedCorsPreflight() {
    HttpHeaders headers = new HttpHeaders();
    headers.setOrigin("https://localhost");
    headers.setAccessControlRequestMethod(HttpMethod.GET);
    headers.setAccessControlRequestHeaders(List.of("authorization"));
    var response =
        client.exchange(
            "/api/v1/equipments", HttpMethod.OPTIONS, new HttpEntity<>(headers), String.class);
    assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    assertThat(response.getHeaders().getAccessControlAllowOrigin()).isEqualTo("https://localhost");
    assertThat(response.getHeaders().getAccessControlAllowMethods()).contains(HttpMethod.GET);
    assertThat(response.getHeaders().getAccessControlAllowHeaders())
        .anyMatch(value -> value.equalsIgnoreCase("authorization"));
  }
}
