package com.labsphere.maintenance.adapter.out.equipment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.labsphere.maintenance.domain.MaintenanceException;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class HttpEquipmentDirectoryTest {
  private static final String URL = "http://equipment.internal/api/v1/equipments/5";
  private MockRestServiceServer server;
  private HttpEquipmentDirectory directory;

  @BeforeEach
  void setUp() {
    RestClient.Builder builder = RestClient.builder().baseUrl("http://equipment.internal");
    server = MockRestServiceServer.bindTo(builder).build();
    directory = new HttpEquipmentDirectory(builder.build());
    Jwt jwt = Jwt.withTokenValue("caller-token").header("alg", "none").subject("user").build();
    SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
  }

  @AfterEach
  void clear() {
    SecurityContextHolder.clearContext();
  }

  @Test
  void forwardsTheCallersTokenAndMapsTheEquipmentIdentity() {
    server
        .expect(requestTo(URL))
        .andExpect(method(HttpMethod.GET))
        .andExpect(header("Authorization", "Bearer caller-token"))
        .andRespond(
            withSuccess(
                """
                {"id":5,"code":"CAC-CHIM-RAMAN-001","name":"Raman","pole":"CHIM",
                 "type":"RAMAN","state":"FONCTIONNEL","archived":false,"version":3}
                """,
                MediaType.APPLICATION_JSON));
    var found = directory.find(5).orElseThrow();
    assertThat(found.code()).isEqualTo("CAC-CHIM-RAMAN-001");
    assertThat(found.pole()).isEqualTo("CHIM");
    assertThat(found.type()).isEqualTo("RAMAN");
    assertThat(found.archived()).isFalse();
    server.verify();
  }

  @Test
  void hiddenOrMissingEquipmentIsAbsent() {
    server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.NOT_FOUND));
    assertThat(directory.find(5)).isEmpty();
    server.reset();
    server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.FORBIDDEN));
    assertThat(directory.find(5)).isEmpty();
    assertThat(directory.find(0)).isEmpty();
    SecurityContextHolder.clearContext();
    assertThat(directory.find(5)).isEmpty();
  }

  @Test
  void upstreamFailuresAndUnexpectedPayloadsAreUnavailable() {
    for (var status :
        new HttpStatus[] {HttpStatus.INTERNAL_SERVER_ERROR, HttpStatus.UNAUTHORIZED}) {
      server.reset();
      server.expect(requestTo(URL)).andRespond(withStatus(status));
      assertUnavailable();
    }
    for (String body :
        new String[] {
          "{\"id\":6,\"code\":\"C\",\"pole\":\"CHIM\",\"type\":\"T\"}",
          "{\"id\":5,\"code\":\"C\",\"pole\":\"chim; drop\",\"type\":\"T\"}",
          "{\"id\":5,\"code\":\" \",\"pole\":\"CHIM\",\"type\":\"T\"}",
          "{\"id\":5,\"code\":\"C\",\"pole\":\"CHIM\"}",
          "not json"
        }) {
      server.reset();
      server.expect(requestTo(URL)).andRespond(withSuccess(body, MediaType.APPLICATION_JSON));
      assertUnavailable();
    }
  }

  @Test
  void onlyAcceptsAFixedHttpBaseUrl() {
    assertThat(new HttpEquipmentDirectory("http://equipment-service:8082", Duration.ofSeconds(2)))
        .isNotNull();
    assertThatThrownBy(
            () -> new HttpEquipmentDirectory("file:///etc/passwd", Duration.ofSeconds(2)))
        .isInstanceOf(IllegalStateException.class);
    assertThatThrownBy(
            () -> new HttpEquipmentDirectory("http://host/path?x=1", Duration.ofSeconds(2)))
        .isInstanceOf(IllegalStateException.class);
  }

  private void assertUnavailable() {
    assertThatThrownBy(() -> directory.find(5))
        .isInstanceOfSatisfying(
            MaintenanceException.class,
            error -> assertThat(error.kind()).isEqualTo(MaintenanceException.Kind.UNAVAILABLE));
  }
}
