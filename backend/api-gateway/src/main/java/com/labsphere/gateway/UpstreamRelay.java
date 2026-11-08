package com.labsphere.gateway;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;

/**
 * Bounded relay to one fixed internal origin. Only allow-listed headers cross it, bodies are
 * size-limited, redirects are refused (502) and authentication is validated again downstream.
 */
final class UpstreamRelay {
  private static final int MAX_REQUEST = 65536;
  private static final int MAX_RESPONSE = 2097152;
  private static final List<String> REQUEST_HEADERS =
      List.of("Authorization", "Content-Type", "Accept", "If-Match", "Idempotency-Key");
  private static final List<String> RESPONSE_HEADERS =
      List.of("Content-Type", "ETag", "Location", "WWW-Authenticate");
  private final URI origin;

  UpstreamRelay(String url, String setting) {
    origin = URI.create(url);
    if (!List.of("http", "https").contains(origin.getScheme())
        || origin.getHost() == null
        || origin.getUserInfo() != null
        || origin.getQuery() != null
        || origin.getFragment() != null
        || !(origin.getPath().isEmpty() || origin.getPath().equals("/"))) {
      throw new IllegalArgumentException(setting + " must be an HTTP origin");
    }
  }

  ResponseEntity<byte[]> forward(HttpServletRequest incoming) {
    HttpURLConnection connection = null;
    try {
      byte[] body = incoming.getInputStream().readNBytes(MAX_REQUEST + 1);
      if (body.length > MAX_REQUEST) return ResponseEntity.status(413).build();
      String query = incoming.getQueryString();
      URI target = origin.resolve(incoming.getRequestURI() + (query == null ? "" : "?" + query));
      connection = (HttpURLConnection) target.toURL().openConnection();
      connection.setInstanceFollowRedirects(false);
      connection.setConnectTimeout(3000);
      connection.setReadTimeout(10000);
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
        byte[] bytes = stream == null ? new byte[0] : stream.readNBytes(MAX_RESPONSE + 1);
        if (bytes.length > MAX_RESPONSE) return ResponseEntity.status(502).build();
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
