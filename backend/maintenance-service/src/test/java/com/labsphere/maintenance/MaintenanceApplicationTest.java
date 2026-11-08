package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestRestTemplate
class MaintenanceApplicationTest extends PostgresFixture {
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
    for (String path :
        List.of(
            "/api/v1/interventions",
            "/api/v1/maintenance-plans",
            "/api/v1/maintenance-providers")) {
      assertThat(client.getForEntity(path, String.class).getStatusCode())
          .isEqualTo(HttpStatus.UNAUTHORIZED);
    }
  }
}
