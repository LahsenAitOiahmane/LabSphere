package com.labsphere.gateway;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Narrow CORS allowance for the local Capacitor shell. The native WebView origin ({@code
 * https://localhost}) calls the loopback gateway through {@code adb reverse}; no public or wildcard
 * origin is accepted.
 */
@Configuration(proxyBeanMethods = false)
final class GatewayCorsConfiguration {
  private static final List<String> ALLOWED_METHODS =
      List.of("GET", "POST", "PUT", "DELETE", "OPTIONS");
  private static final List<String> ALLOWED_HEADERS =
      List.of("Authorization", "Content-Type", "Accept", "If-Match", "Idempotency-Key");
  private static final List<String> EXPOSED_HEADERS =
      List.of(
          "Content-Type",
          "ETag",
          "Location",
          "WWW-Authenticate",
          "Content-Disposition",
          "X-Content-SHA256",
          "X-Content-Type-Options");

  @Bean
  CorsConfigurationSource corsConfigurationSource(
      @Value("${labsphere.security.cors-allowed-origins:https://localhost,capacitor://localhost}")
          List<String> origins) {
    CorsConfiguration configuration = new CorsConfiguration();
    configuration.setAllowedOrigins(origins);
    configuration.setAllowedMethods(ALLOWED_METHODS);
    configuration.setAllowedHeaders(ALLOWED_HEADERS);
    configuration.setExposedHeaders(EXPOSED_HEADERS);
    configuration.setAllowCredentials(false);
    configuration.setMaxAge(3600L);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", configuration);
    return source;
  }
}
