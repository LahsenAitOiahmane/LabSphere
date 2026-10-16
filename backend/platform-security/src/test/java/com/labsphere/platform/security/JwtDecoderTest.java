package com.labsphere.platform.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Date;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;

class JwtDecoderTest {
  private static final String ISSUER = "https://issuer.example/realms/cac";
  private static RSAKey signingKey;
  private static HttpServer server;
  private static JwtDecoder decoder;

  @BeforeAll
  static void setUp() throws Exception {
    var generator = KeyPairGenerator.getInstance("RSA");
    generator.initialize(2048);
    var pair = generator.generateKeyPair();
    signingKey =
        new RSAKey.Builder((RSAPublicKey) pair.getPublic())
            .privateKey((RSAPrivateKey) pair.getPrivate())
            .keyID("synthetic-test-key")
            .build();
    byte[] jwks = new JWKSet(signingKey.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/certs",
        exchange -> {
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, jwks.length);
          try (var output = exchange.getResponseBody()) {
            output.write(jwks);
          }
        });
    server.createContext(
        "/issuer/.well-known/openid-configuration",
        exchange -> {
          String origin = "http://127.0.0.1:" + server.getAddress().getPort();
          byte[] discovery =
              ("{\"issuer\":\"" + origin + "/issuer\",\"jwks_uri\":\"" + origin + "/certs\"}")
                  .getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, discovery.length);
          try (var output = exchange.getResponseBody()) {
            output.write(discovery);
          }
        });
    server.start();
    decoder =
        new PlatformSecurityConfiguration()
            .jwtDecoder(
                ISSUER,
                "labsphere-api",
                "http://127.0.0.1:" + server.getAddress().getPort() + "/certs");
  }

  @AfterAll
  static void tearDown() {
    if (server != null) {
      server.stop(0);
    }
  }

  @Test
  void blankPrivateJwksLocationRetainsIssuerDiscovery() throws Exception {
    String issuer = "http://127.0.0.1:" + server.getAddress().getPort() + "/issuer";
    JwtDecoder discoveryDecoder =
        new PlatformSecurityConfiguration().jwtDecoder(issuer, "labsphere-api", "");
    assertThat(
            discoveryDecoder
                .decode(token(issuer, "labsphere-api", Instant.now().plusSeconds(300)))
                .getIssuer())
        .hasToString(issuer);
  }

  @Test
  void privateJwksLocationStillAcceptsCorrectPublicIssuer() throws Exception {
    assertThat(
            decoder
                .decode(token(ISSUER, "labsphere-api", Instant.now().plusSeconds(300)))
                .getIssuer())
        .hasToString(ISSUER);
  }

  @Test
  void privateJwksLocationDoesNotDisableIssuerValidation() throws Exception {
    String candidate =
        token("https://wrong.example/realms/cac", "labsphere-api", Instant.now().plusSeconds(300));
    assertThatThrownBy(() -> decoder.decode(candidate)).isInstanceOf(JwtException.class);
  }

  @Test
  void privateJwksLocationDoesNotDisableAudienceValidation() throws Exception {
    String candidate = token(ISSUER, "another-api", Instant.now().plusSeconds(300));
    assertThatThrownBy(() -> decoder.decode(candidate)).isInstanceOf(JwtException.class);
  }

  @Test
  void privateJwksLocationDoesNotDisableExpiryValidation() throws Exception {
    String candidate = token(ISSUER, "labsphere-api", Instant.now().minusSeconds(300));
    assertThatThrownBy(() -> decoder.decode(candidate)).isInstanceOf(JwtException.class);
  }

  private static String token(String issuer, String audience, Instant expiry) throws JOSEException {
    var claims =
        new JWTClaimsSet.Builder()
            .issuer(issuer)
            .audience(audience)
            .subject("synthetic-test-user")
            .expirationTime(Date.from(expiry))
            .build();
    var signed =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(signingKey.getKeyID()).build(), claims);
    signed.sign(new RSASSASigner(signingKey));
    return signed.serialize();
  }
}
