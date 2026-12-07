package com.labsphere.calibration.adapter.out.document;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.labsphere.calibration.application.CertificateDocuments;
import com.labsphere.calibration.domain.CalibrationException;
import java.net.http.HttpClient;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public final class HttpCertificateDocuments implements CertificateDocuments {
  @JsonIgnoreProperties(ignoreUnknown = true)
  record Document(
      long id,
      int version,
      String category,
      String contentType,
      String sha256,
      Long equipmentId,
      String pole,
      boolean archived,
      long size) {}

  private final RestClient client;

  public HttpCertificateDocuments(
      @Value("${DOCUMENT_SERVICE_URL:http://localhost:8086}") String origin) {
    if (!origin.matches("https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?/?"))
      throw new IllegalStateException("Invalid fixed document origin");
    var http =
        HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    var factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(Duration.ofSeconds(15));
    client = RestClient.builder().baseUrl(origin).requestFactory(factory).build();
  }

  @Override
  public Proof verify(long id, long equipmentId, String pole) {
    var authentication = SecurityContextHolder.getContext().getAuthentication();
    if (!(authentication instanceof JwtAuthenticationToken jwt) || id <= 0) throw invalid();
    try {
      var request =
          client
              .get()
              .uri("/api/v1/documents/{id}", id)
              .headers(h -> h.setBearerAuth(jwt.getToken().getTokenValue()));
      Document doc = request.retrieve().body(Document.class);
      if (doc == null
          || doc.id() != id
          || doc.archived()
          || !"CERTIFICAT".equals(doc.category())
          || !"application/pdf".equals(doc.contentType())
          || doc.equipmentId() == null
          || doc.equipmentId() != equipmentId
          || !pole.equals(doc.pole())
          || doc.size() < 1
          || doc.size() > 10 * 1024 * 1024) throw invalid();
      byte[] bytes =
          client
              .get()
              .uri("/api/v1/documents/{id}/content?version={version}", id, doc.version())
              .headers(h -> h.setBearerAuth(jwt.getToken().getTokenValue()))
              .retrieve()
              .body(byte[].class);
      if (bytes == null || bytes.length != doc.size() || !hash(bytes).equals(doc.sha256()))
        throw invalid();
      return new Proof(doc.id(), doc.version(), doc.sha256());
    } catch (HttpClientErrorException error) {
      if (error.getStatusCode().value() == 403 || error.getStatusCode().value() == 404)
        throw invalid();
      throw unavailable();
    } catch (RestClientException error) {
      throw unavailable();
    }
  }

  private static String hash(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException error) {
      throw new IllegalStateException("SHA-256 unavailable", error);
    }
  }

  private static CalibrationException invalid() {
    return CalibrationException.invalid(
        "Certificat PDF inexistant, altéré ou associé à un autre équipement/pôle.");
  }

  private static CalibrationException unavailable() {
    return new CalibrationException(
        CalibrationException.Kind.UNAVAILABLE, "Vérification du service Documents indisponible.");
  }
}
