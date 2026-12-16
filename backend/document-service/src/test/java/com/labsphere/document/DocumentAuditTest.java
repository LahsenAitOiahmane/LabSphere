package com.labsphere.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** SCRUM-143: the document audit is readable only by Direction and Quality, never writable. */
@SpringBootTest
@AutoConfigureMockMvc
class DocumentAuditTest extends PostgresFixture {
  @TempDir static Path objects;

  @DynamicPropertySource
  static void storage(DynamicPropertyRegistry registry) {
    registry.add("DOCUMENT_STORAGE_DIR", () -> objects.toString());
  }

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @MockitoBean JwtDecoder decoder;

  private static final String AUDIT = "/api/v1/audit/document";

  private static RequestPostProcessor as(String role, String pole) {
    return jwt()
        .jwt(j -> j.subject("person-" + role).claim("pole_codes", Set.of(pole)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private static MockMultipartFile pdf(String text) {
    return new MockMultipartFile(
        "file",
        "proof.pdf",
        "application/pdf",
        ("%PDF-1.7\n" + text).getBytes(StandardCharsets.US_ASCII));
  }

  /** Creates, versions then archives one document: three audited changes. */
  private long documentWithHistory() throws Exception {
    var created =
        mvc.perform(
                multipart("/api/v1/documents")
                    .file(pdf("v1"))
                    .param("category", "RAPPORT")
                    .param("pole", "CHIM")
                    .header("Idempotency-Key", UUID.randomUUID().toString())
                    .with(as("TECHNICIEN", "CHIM")))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    long id = json.readTree(created).get("id").asLong();
    mvc.perform(
            multipart("/api/v1/documents/{id}/versions", id)
                .file(pdf("v2"))
                .header("If-Match", "\"0\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isOk());
    mvc.perform(
            post("/api/v1/documents/{id}/archive", id)
                .header("If-Match", "\"1\"")
                .with(as("TECHNICIEN", "CHIM")))
        .andExpect(status().isOk());
    return id;
  }

  private JsonNode read(String query, RequestPostProcessor who) throws Exception {
    return json.readTree(
        mvc.perform(get(AUDIT + query).with(who))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  @Test
  void directionReadsEveryChangeNewestFirstWithBeforeAndAfter() throws Exception {
    long id = documentWithHistory();
    JsonNode page = read("?entityId=" + id, as("DIRECTEUR", "OTHER"));
    assertThat(page.get("total").asLong()).isEqualTo(3);
    assertThat(page.get("snapshot").asLong()).isPositive();
    JsonNode items = page.get("items");
    assertThat(items).hasSize(3);
    assertThat(items.get(0).get("action").asString()).isEqualTo("ARCHIVE");
    assertThat(items.get(1).get("action").asString()).isEqualTo("VERSION");
    assertThat(items.get(2).get("action").asString()).isEqualTo("CREATE");
    JsonNode creation = items.get(2);
    assertThat(creation.get("service").asString()).isEqualTo("document");
    assertThat(creation.get("entityId").asLong()).isEqualTo(id);
    assertThat(creation.get("actor").asString()).isEqualTo("person-TECHNICIEN");
    assertThat(creation.get("before").isNull()).isTrue();
    assertThat(creation.get("after").get("version").asInt()).isEqualTo(1);
    JsonNode archive = items.get(0);
    assertThat(archive.get("before").get("archived").asBoolean()).isFalse();
    assertThat(archive.get("after").get("archived").asBoolean()).isTrue();
  }

  @Test
  void aSnapshotKeepsLaterPagesStableWhileNewChangesArrive() throws Exception {
    long id = documentWithHistory();
    JsonNode first = read("?entityId=" + id + "&size=2&page=1", as("QUALITE", "OTHER"));
    long snapshot = first.get("snapshot").asLong();
    assertThat(first.get("items")).hasSize(2);
    documentWithHistory(); // newer audit rows, outside the snapshot
    JsonNode second =
        read("?entityId=" + id + "&size=2&page=2&snapshot=" + snapshot, as("QUALITE", "OTHER"));
    assertThat(second.get("total").asLong()).isEqualTo(3);
    assertThat(second.get("snapshot").asLong()).isEqualTo(snapshot);
    assertThat(second.get("items")).hasSize(1);
    assertThat(second.get("items").get(0).get("action").asString()).isEqualTo("CREATE");
  }

  @Test
  void filtersByActorActionAndPeriod() throws Exception {
    long id = documentWithHistory();
    String base = "?entityId=" + id;
    assertThat(read(base + "&action=VERSION", as("DIRECTEUR", "X")).get("total").asLong())
        .isEqualTo(1);
    assertThat(read(base + "&actor=person-TECHNICIEN", as("DIRECTEUR", "X")).get("total").asLong())
        .isEqualTo(3);
    assertThat(read(base + "&actor=someone-else", as("DIRECTEUR", "X")).get("total").asLong())
        .isZero();
    Instant now = Instant.now();
    String past = now.minus(1, ChronoUnit.HOURS).toString();
    String future = now.plus(1, ChronoUnit.HOURS).toString();
    assertThat(
            read(base + "&from=" + past + "&until=" + future, as("DIRECTEUR", "X"))
                .get("total")
                .asLong())
        .isEqualTo(3);
    assertThat(read(base + "&from=" + future, as("DIRECTEUR", "X")).get("total").asLong()).isZero();
  }

  @Test
  void onlyDirectionAndQualityMayReadTheAudit() throws Exception {
    mvc.perform(get(AUDIT).with(as("TECHNICIEN", "CHIM"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("RESPONSABLE_POLE", "CHIM"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("UTILISATEUR", "CHIM"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT)).andExpect(status().isUnauthorized());
    mvc.perform(get(AUDIT).with(as("QUALITE", "OTHER")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.page").value(1))
        .andExpect(jsonPath("$.size").value(20));
  }

  @Test
  void invalidFiltersAreRefused() throws Exception {
    String later = Instant.now().toString();
    String earlier = Instant.now().minus(1, ChronoUnit.DAYS).toString();
    for (String query :
        new String[] {
          "?page=0",
          "?size=0",
          "?size=101",
          "?snapshot=-1",
          "?action=" + "A".repeat(41),
          "?from=" + later + "&until=" + earlier
        }) {
      mvc.perform(get(AUDIT + query).with(as("DIRECTEUR", "X"))).andExpect(status().isBadRequest());
    }
  }
}
