package com.labsphere.maintenance.adapter.out.equipment;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.labsphere.maintenance.application.EquipmentDirectory;
import com.labsphere.maintenance.domain.MaintenanceException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Reads equipment identity from its owner. The upstream URL is fixed configuration (never caller
 * input) and the caller's own bearer token is forwarded, so equipment-service applies its pole
 * rules to this lookup too. 403/404 mean "not visible"; anything else is a dependency failure.
 */
@Component
public final class HttpEquipmentDirectory implements EquipmentDirectory {
  private final RestClient client;

  @Autowired
  public HttpEquipmentDirectory(
      @Value("${labsphere.maintenance.equipment-base-url}") String baseUrl,
      @Value("${labsphere.maintenance.equipment-timeout:3s}") Duration timeout) {
    this(build(baseUrl, timeout));
  }

  HttpEquipmentDirectory(RestClient client) {
    this.client = client;
  }

  @Override
  public Optional<EquipmentRef> find(long equipmentId) {
    String token = currentToken();
    if (token == null || equipmentId <= 0) return Optional.empty();
    EquipmentView view;
    try {
      view =
          client
              .get()
              .uri("/api/v1/equipments/{id}", equipmentId)
              .accept(MediaType.APPLICATION_JSON)
              .headers(headers -> headers.setBearerAuth(token))
              .retrieve()
              .body(EquipmentView.class);
    } catch (HttpClientErrorException error) {
      int status = error.getStatusCode().value();
      if (status == 403 || status == 404) return Optional.empty();
      throw unavailable();
    } catch (RestClientException error) {
      throw unavailable();
    }
    if (view == null
        || view.id() == null
        || view.id() != equipmentId
        || view.code() == null
        || view.code().isBlank()
        || view.code().length() > 80
        || view.pole() == null
        || !view.pole().matches("[A-Z0-9]{1,10}")
        || view.type() == null
        || !view.type().matches("[A-Z0-9]{1,20}")) {
      throw unavailable();
    }
    return Optional.of(
        new EquipmentRef(
            view.id(),
            view.code(),
            view.pole(),
            view.type(),
            Boolean.TRUE.equals(view.archived())));
  }

  private static String currentToken() {
    Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
    return authentication instanceof JwtAuthenticationToken jwt
        ? jwt.getToken().getTokenValue()
        : null;
  }

  private static RestClient build(String baseUrl, Duration timeout) {
    if (!baseUrl.matches("https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?/?")) {
      throw new IllegalStateException("Invalid fixed equipment-service URL");
    }
    HttpClient http =
        HttpClient.newBuilder()
            .connectTimeout(timeout)
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(timeout);
    return RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
  }

  private static MaintenanceException unavailable() {
    return new MaintenanceException(
        MaintenanceException.Kind.UNAVAILABLE, "Le service équipements est indisponible.");
  }

  @JsonIgnoreProperties(ignoreUnknown = true)
  record EquipmentView(Long id, String code, String pole, String type, Boolean archived) {}
}
