package com.labsphere.gateway;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/** Bounded relay to fixed domain service origins. Services validate authentication again. */
@RestController
public final class DomainApiProxy {
  private static final int MAX_REQUEST = 65536;
  // A calibration can submit 200 measurements with Unicode labels.
  private static final int MAX_MEASURES_REQUEST = 262144;
  private static final int MAX_RESPONSE = 2097152;
  // Document uploads: a 10 MiB file plus multipart framing and form fields (document-service
  // accepts at most 11 MB per request); downloads return at most the 10 MiB file.
  private static final int MAX_DOCUMENT_REQUEST = 11 * 1024 * 1024;
  private static final int MAX_DOCUMENT_RESPONSE = 10 * 1024 * 1024 + 65536;
  private static final int READ_TIMEOUT = 10000;
  // Storing or reading a large file in Azure Blob Storage can take longer than a JSON call.
  private static final int DOCUMENT_READ_TIMEOUT = 60000;
  private static final List<String> REQUEST_HEADERS =
      List.of("Authorization", "Content-Type", "Accept", "If-Match", "Idempotency-Key");
  private static final List<String> RESPONSE_HEADERS =
      List.of(
          "Content-Type",
          "ETag",
          "Location",
          "WWW-Authenticate",
          "Content-Disposition",
          "X-Content-SHA256",
          "X-Content-Type-Options");
  private final URI equipmentOrigin;
  private final URI maintenanceOrigin;
  private final URI calibrationOrigin;
  private final URI stockOrigin;
  private final URI documentOrigin;
  private final URI notificationOrigin;

  public DomainApiProxy(
      @Value("${EQUIPMENT_SERVICE_URL:http://localhost:8082}") String equipmentUrl,
      @Value("${MAINTENANCE_SERVICE_URL:http://localhost:8083}") String maintenanceUrl,
      @Value("${CALIBRATION_SERVICE_URL:http://localhost:8084}") String calibrationUrl,
      @Value("${STOCK_SERVICE_URL:http://localhost:8085}") String stockUrl,
      @Value("${DOCUMENT_SERVICE_URL:http://localhost:8086}") String documentUrl,
      @Value("${NOTIFICATION_SERVICE_URL:http://localhost:8087}") String notificationUrl) {
    equipmentOrigin = httpOrigin(equipmentUrl);
    maintenanceOrigin = httpOrigin(maintenanceUrl);
    calibrationOrigin = httpOrigin(calibrationUrl);
    stockOrigin = httpOrigin(stockUrl);
    documentOrigin = httpOrigin(documentUrl);
    notificationOrigin = httpOrigin(notificationUrl);
  }

  private static URI httpOrigin(String url) {
    URI origin = URI.create(url);
    if (!List.of("http", "https").contains(origin.getScheme())
        || origin.getHost() == null
        || origin.getUserInfo() != null
        || origin.getQuery() != null
        || origin.getFragment() != null
        || !(origin.getPath().isEmpty() || origin.getPath().equals("/"))) {
      throw new IllegalArgumentException("Domain service URL must be an HTTP origin");
    }
    return origin;
  }

  @RequestMapping(
      value = {
        "/api/v1/audit/equipment",
        "/api/v1/equipments",
        "/api/v1/equipments/{id:[0-9]+}",
        "/api/v1/equipment-references/{catalog:poles|types}"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relay(HttpServletRequest incoming) {
    return relay(incoming, equipmentOrigin, MAX_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  @RequestMapping(
      value = {
        "/api/v1/audit/maintenance",
        "/api/v1/maintenance-plans",
        "/api/v1/maintenance-plans/{id:[0-9]+}",
        "/api/v1/maintenance-providers",
        "/api/v1/maintenance-providers/{id:[0-9]+}",
        "/api/v1/interventions",
        "/api/v1/interventions/{id:[0-9]+}",
        "/api/v1/interventions/{id:[0-9]+}/{step:assignment|start|resolution|validation|rejection|cancellation|history|parts}"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relayMaintenance(HttpServletRequest incoming) {
    return relay(incoming, maintenanceOrigin, MAX_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  @RequestMapping(
      value = {
        "/api/v1/audit/calibration",
        "/api/v1/calibration-plans",
        "/api/v1/calibration-plans/{id:[0-9]+}",
        "/api/v1/calibration-standards",
        "/api/v1/calibration-standards/{id:[0-9]+}",
        "/api/v1/calibrations",
        "/api/v1/calibrations/{id:[0-9]+}",
        "/api/v1/calibrations/{id:[0-9]+}/{step:submission|decision|signature|certificate}",
        "/api/v1/non-conformities",
        "/api/v1/non-conformities/{id:[0-9]+}",
        "/api/v1/non-conformities/{id:[0-9]+}/{step:analysis|actions|treatment|verification-request|verification}",
        "/api/v1/non-conformities/{id:[0-9]+}/actions/{actionId:[0-9]+}/completion",
        "/api/v1/equipment-status/{equipmentId:[0-9]+}"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relayCalibration(HttpServletRequest incoming) {
    return relay(incoming, calibrationOrigin, MAX_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  @RequestMapping(
      value = "/api/v1/calibrations/{id:[0-9]+}/measures",
      method = {RequestMethod.GET, RequestMethod.PUT})
  public ResponseEntity<byte[]> relayMeasures(HttpServletRequest incoming) {
    return relay(incoming, calibrationOrigin, MAX_MEASURES_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  // Maintenance PieceUsed events are internal only (event consumer); never relayed from users.
  @RequestMapping(
      value = {
        "/api/v1/audit/stock",
        "/api/v1/stock-products",
        "/api/v1/stock-products/{id:[0-9]+}",
        "/api/v1/stock-products/{id:[0-9]+}/{step:lots|movements|receipts|consumptions|adjustments}",
        "/api/v1/stock-lots/expiring"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relayStock(HttpServletRequest incoming) {
    return relay(incoming, stockOrigin, MAX_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  /** Alerts and e-mail preferences. Domain events are never accepted from users. */
  @RequestMapping(
      value = {
        "/api/v1/audit/notification",
        "/api/v1/alerts",
        "/api/v1/alerts/{id:[0-9]+}",
        "/api/v1/alerts/{id:[0-9]+}/acknowledgement",
        "/api/v1/notification-preferences",
        "/api/v1/notification-preferences/digest"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT})
  public ResponseEntity<byte[]> relayNotifications(HttpServletRequest incoming) {
    return relay(incoming, notificationOrigin, MAX_REQUEST, MAX_RESPONSE, READ_TIMEOUT);
  }

  /** Multipart bodies are relayed byte for byte; the gateway never parses them. */
  @RequestMapping(
      value = {
        "/api/v1/audit/document",
        "/api/v1/documents",
        "/api/v1/documents/{id:[0-9]+}",
        "/api/v1/documents/{id:[0-9]+}/content",
        "/api/v1/documents/{id:[0-9]+}/archive",
        "/api/v1/documents/{id:[0-9]+}/versions",
        "/api/v1/documents/{id:[0-9]+}/versions/{number:[0-9]+}/content"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relayDocuments(HttpServletRequest incoming) {
    return relay(
        incoming,
        documentOrigin,
        MAX_DOCUMENT_REQUEST,
        MAX_DOCUMENT_RESPONSE,
        DOCUMENT_READ_TIMEOUT);
  }

  private ResponseEntity<byte[]> relay(
      HttpServletRequest incoming,
      URI origin,
      int requestLimit,
      int responseLimit,
      int readTimeout) {
    HttpURLConnection connection = null;
    try {
      byte[] body = incoming.getInputStream().readNBytes(requestLimit + 1);
      if (body.length > requestLimit) return ResponseEntity.status(413).build();
      String query = incoming.getQueryString();
      URI target = origin.resolve(incoming.getRequestURI() + (query == null ? "" : "?" + query));
      connection = (HttpURLConnection) target.toURL().openConnection();
      connection.setInstanceFollowRedirects(false);
      connection.setConnectTimeout(3000);
      connection.setReadTimeout(readTimeout);
      connection.setRequestMethod(incoming.getMethod());
      for (String header : REQUEST_HEADERS) {
        String value = incoming.getHeader(header);
        if (value != null) connection.setRequestProperty(header, value);
      }
      if (body.length > 0) {
        connection.setDoOutput(true);
        connection.setFixedLengthStreamingMode(body.length);
        try (var output = connection.getOutputStream()) {
          output.write(body);
        }
      }
      int status = connection.getResponseCode();
      if (status >= 300 && status < 400) return ResponseEntity.status(502).build();
      try (var stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream()) {
        byte[] bytes = stream == null ? new byte[0] : stream.readNBytes(responseLimit + 1);
        if (bytes.length > responseLimit) return ResponseEntity.status(502).build();
        var headers = new HttpHeaders();
        for (String header : RESPONSE_HEADERS) {
          String value = connection.getHeaderField(header);
          if (value != null) headers.set(header, value);
        }
        headers.setCacheControl("no-store");
        return ResponseEntity.status(status).headers(headers).body(bytes);
      }
    } catch (IOException error) {
      return ResponseEntity.status(502).build();
    } finally {
      if (connection != null) connection.disconnect();
    }
  }
}
