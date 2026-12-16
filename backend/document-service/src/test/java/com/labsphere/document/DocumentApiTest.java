package com.labsphere.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class DocumentApiTest extends PostgresFixture {
  @TempDir static Path objects;

  @DynamicPropertySource
  static void storage(DynamicPropertyRegistry registry) {
    registry.add("DOCUMENT_STORAGE_DIR", () -> objects.toString());
  }

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate jdbc;
  @MockitoBean JwtDecoder decoder;
  private static final byte[] PDF = "%PDF-1.7\noriginal".getBytes(StandardCharsets.US_ASCII);

  private static RequestPostProcessor as(String role, String pole) {
    return jwt()
        .jwt(j -> j.subject("person-" + role).claim("pole_codes", Set.of(pole)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private long create(UUID key) throws Exception {
    var response =
        mvc.perform(
                multipart("/api/v1/documents")
                    .file(file(PDF))
                    .param("category", "CERTIFICAT")
                    .param("pole", "CHIM")
                    .header("Idempotency-Key", key.toString())
                    .with(as("TECHNICIEN", "CHIM")))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse();
    return json.readTree(response.getContentAsString()).get("id").asLong();
  }

  private static MockMultipartFile file(byte[] body) {
    return new MockMultipartFile("file", "certificate.pdf", "application/pdf", body);
  }

  @Test
  void uploadVersionArchiveAndOldContentSurvive() throws Exception {
    long id = create(UUID.randomUUID());
    mvc.perform(get("/api/v1/documents/{id}/content", id).with(as("DIRECTEUR", "OTHER")))
        .andExpect(status().isOk())
        .andExpect(content().bytes(PDF));
    byte[] newer = "%PDF-1.7\nnew".getBytes(StandardCharsets.US_ASCII);
    mvc.perform(
            multipart("/api/v1/documents/{id}/versions", id)
                .file(file(newer))
                .header("If-Match", "\"0\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.version").value(2));
    mvc.perform(
            multipart("/api/v1/documents/{id}/versions", id)
                .file(file(newer))
                .header("If-Match", "\"0\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isConflict());
    mvc.perform(get("/api/v1/documents/{id}/content?version=1", id).with(as("QUALITE", "OTHER")))
        .andExpect(content().bytes(PDF));
    mvc.perform(get("/api/v1/documents/{id}/versions", id).with(as("UTILISATEUR", "CHIM")))
        .andExpect(jsonPath("$.length()").value(2));
    mvc.perform(
            post("/api/v1/documents/{id}/archive", id)
                .header("If-Match", "\"1\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.archived").value(true));
    mvc.perform(
            multipart("/api/v1/documents/{id}/versions", id)
                .file(file(newer))
                .header("If-Match", "\"2\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isConflict());
  }

  @Test
  void replayIsIdempotentAndChangedPayloadConflicts() throws Exception {
    UUID key = UUID.randomUUID();
    long id = create(key);
    assertThat(create(key)).isEqualTo(id);
    mvc.perform(
            multipart("/api/v1/documents")
                .file(file("%PDF-other".getBytes(StandardCharsets.US_ASCII)))
                .param("category", "CERTIFICAT")
                .param("pole", "CHIM")
                .header("Idempotency-Key", key)
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isConflict());
  }

  @Test
  void scopesWritesAndAnonymousRequestsAreEnforced() throws Exception {
    long id = create(UUID.randomUUID());
    mvc.perform(get("/api/v1/documents/{id}", id)).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/documents/{id}", id).with(as("TECHNICIEN", "PHYS")))
        .andExpect(status().isNotFound());
    mvc.perform(
            get("/api/v1/documents?q=certificate&category=CERTIFICAT")
                .with(as("TECHNICIEN", "PHYS")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.total").value(0));
    mvc.perform(
            multipart("/api/v1/documents")
                .file(file(PDF))
                .param("category", "CERTIFICAT")
                .param("pole", "CHIM")
                .header("Idempotency-Key", UUID.randomUUID())
                .with(as("UTILISATEUR", "CHIM")))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/documents?page=0").with(as("DIRECTEUR", "CHIM")))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/documents?category=INVALID").with(as("DIRECTEUR", "CHIM")))
        .andExpect(status().isBadRequest());
    mvc.perform(
            post("/api/v1/documents/{id}/archive", id)
                .header("If-Match", "invalid")
                .with(as("DIRECTEUR", "CHIM")))
        .andExpect(status().isBadRequest());
  }

  @Test
  void mimeSpoofingTraversalAndUnknownVersionsAreRejected() throws Exception {
    for (MockMultipartFile invalid :
        List.of(
            new MockMultipartFile("file", "../x.pdf", "application/pdf", PDF),
            new MockMultipartFile(
                "file", "x.pdf", "application/pdf", "fake".getBytes(StandardCharsets.UTF_8)),
            new MockMultipartFile("file", "x.html", "text/html", PDF),
            new MockMultipartFile("file", "x.pdf", "application/pdf", new byte[0]))) {
      mvc.perform(
              multipart("/api/v1/documents")
                  .file(invalid)
                  .param("category", "AUTRE")
                  .param("pole", "CHIM")
                  .header("Idempotency-Key", UUID.randomUUID())
                  .with(as("DIRECTEUR", "CHIM")))
          .andExpect(status().isBadRequest());
    }
    long id = create(UUID.randomUUID());
    mvc.perform(get("/api/v1/documents/{id}/content?version=999", id).with(as("DIRECTEUR", "CHIM")))
        .andExpect(status().isNotFound());
  }

  @Test
  void tamperingIsDetectedAndDatabaseVersionsAreImmutable() throws Exception {
    long id = create(UUID.randomUUID());
    String key =
        jdbc.queryForObject(
            "SELECT storage_key::text FROM document.versions WHERE document_id=?",
            String.class,
            id);
    Files.writeString(objects.resolve(key), "tampered");
    mvc.perform(get("/api/v1/documents/{id}/content", id).with(as("DIRECTEUR", "CHIM")))
        .andExpect(status().isServiceUnavailable());
    for (String sql :
        List.of(
            "UPDATE document.versions SET sha256='x'",
            "DELETE FROM document.versions",
            "TRUNCATE document.versions"))
      assertThatThrownBy(() -> jdbc.execute(sql))
          .isInstanceOf(org.springframework.dao.DataAccessException.class);
    assertThatThrownBy(() -> jdbc.execute("SELECT * FROM stock.private_probe"))
        .isInstanceOf(org.springframework.dao.DataAccessException.class);
  }
}
