package com.labsphere.stock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** SCRUM-143: the stock audit is readable only by Direction and Quality, never writable. */
@SpringBootTest
@AutoConfigureMockMvc
class StockAuditTest extends PostgresFixture {
  private static final String AUDIT = "/api/v1/audit/stock";

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @MockitoBean JwtDecoder decoder;

  private static RequestPostProcessor as(String subject, String role) {
    return jwt()
        .jwt(token -> token.subject(subject).claim("pole_codes", List.of()))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private Map<String, Object> productBody(String reference, String name) {
    Map<String, Object> body = new HashMap<>();
    body.put("reference", reference);
    body.put("name", name);
    body.put("type", "CONSOMMABLE");
    body.put("unit", "unite");
    body.put("minimumStock", "2");
    body.put("chemical", null);
    return body;
  }

  /** Creates, updates then archives one product: three audited changes. */
  private long productWithHistory() throws Exception {
    String reference = "REF-" + UUID.randomUUID();
    String created =
        mvc.perform(
                post("/api/v1/stock-products")
                    .with(as("person-MANAGER", "RESPONSABLE_POLE"))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(productBody(reference, "Gants nitrile M"))))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    long id = json.readTree(created).get("id").asLong();
    mvc.perform(
            put("/api/v1/stock-products/{id}", id)
                .with(as("person-MANAGER2", "RESPONSABLE_POLE"))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(productBody(reference, "Gants nitrile L"))))
        .andExpect(status().isOk());
    mvc.perform(
            delete("/api/v1/stock-products/{id}", id)
                .with(as("person-MANAGER2", "RESPONSABLE_POLE"))
                .header("If-Match", "\"1\""))
        .andExpect(status().isNoContent());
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
    long id = productWithHistory();
    JsonNode page = read("?entityId=" + id, as("d", "DIRECTEUR"));
    assertThat(page.get("total").asLong()).isEqualTo(3);
    assertThat(page.get("snapshot").asLong()).isPositive();
    JsonNode items = page.get("items");
    assertThat(items).hasSize(3);

    JsonNode creation = items.get(2);
    assertThat(items.get(0).get("action").asString()).isEqualTo("ARCHIVE");
    assertThat(items.get(1).get("action").asString()).isEqualTo("UPDATE");
    assertThat(creation.get("action").asString()).isEqualTo("CREATE");
    assertThat(creation.get("service").asString()).isEqualTo("stock");
    assertThat(creation.get("entityType").asString()).isEqualTo("Product");
    assertThat(creation.get("entityId").asLong()).isEqualTo(id);
    assertThat(creation.get("actor").asString()).isEqualTo("person-MANAGER");
    assertThat(creation.get("before").isNull()).isTrue();
    assertThat(creation.get("after").get("details").get("name").asString())
        .isEqualTo("Gants nitrile M");
    assertThat(creation.get("after").get("active").asBoolean()).isTrue();

    JsonNode update = items.get(1);
    assertThat(update.get("actor").asString()).isEqualTo("person-MANAGER2");
    assertThat(update.get("before").get("details").get("name").asString())
        .isEqualTo("Gants nitrile M");
    assertThat(update.get("after").get("details").get("name").asString())
        .isEqualTo("Gants nitrile L");

    JsonNode archive = items.get(0);
    assertThat(archive.get("before").get("active").asBoolean()).isTrue();
    assertThat(archive.get("after").get("active").asBoolean()).isFalse();
  }

  @Test
  void aSnapshotKeepsLaterPagesStableWhileNewChangesArrive() throws Exception {
    productWithHistory();
    JsonNode first = read("?size=2&page=1", as("q", "QUALITE"));
    long snapshot = first.get("snapshot").asLong();
    assertThat(first.get("items")).hasSize(2);
    assertThat(first.get("total").asLong()).isGreaterThanOrEqualTo(3);
    Set<Long> firstIds = new HashSet<>();
    first.get("items").forEach(item -> firstIds.add(item.get("id").asLong()));

    productWithHistory(); // newer audit rows, outside the snapshot
    JsonNode second = read("?size=2&page=2&snapshot=" + snapshot, as("q", "QUALITE"));
    assertThat(second.get("total").asLong()).isEqualTo(first.get("total").asLong());
    assertThat(second.get("snapshot").asLong()).isEqualTo(snapshot);
    assertThat(second.get("items")).hasSize((int) Math.min(2, first.get("total").asLong() - 2));
    second
        .get("items")
        .forEach(item -> assertThat(firstIds).doesNotContain(item.get("id").asLong()));
  }

  @Test
  void filtersByActorActionEntityAndPeriod() throws Exception {
    long id = productWithHistory();
    String base = "?entityId=" + id;
    assertThat(read(base + "&action=UPDATE", as("d", "DIRECTEUR")).get("total").asLong())
        .isEqualTo(1);
    assertThat(read(base + "&actor=person-MANAGER", as("d", "DIRECTEUR")).get("total").asLong())
        .isEqualTo(1);
    assertThat(read(base + "&actor=person-MANAGER2", as("d", "DIRECTEUR")).get("total").asLong())
        .isEqualTo(2);
    assertThat(read(base + "&actor=someone-else", as("d", "DIRECTEUR")).get("total").asLong())
        .isZero();
    Instant now = Instant.now();
    String past = now.minus(1, ChronoUnit.HOURS).toString();
    String future = now.plus(1, ChronoUnit.HOURS).toString();
    assertThat(
            read(base + "&from=" + past + "&until=" + future, as("d", "DIRECTEUR"))
                .get("total")
                .asLong())
        .isEqualTo(3);
    assertThat(read(base + "&from=" + future, as("d", "DIRECTEUR")).get("total").asLong()).isZero();
  }

  @Test
  void onlyDirectionAndQualityMayReadTheAudit() throws Exception {
    mvc.perform(get(AUDIT).with(as("t", "TECHNICIEN"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("m", "RESPONSABLE_POLE"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("u", "UTILISATEUR"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT)).andExpect(status().isUnauthorized());
    mvc.perform(get(AUDIT).with(as("q", "QUALITE")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.page").value(1))
        .andExpect(jsonPath("$.size").value(20));
    mvc.perform(get(AUDIT).with(as("d", "DIRECTEUR"))).andExpect(status().isOk());
  }

  @Test
  void invalidFiltersAreRefused() throws Exception {
    String later = Instant.now().toString();
    String earlier = Instant.now().minus(1, ChronoUnit.DAYS).toString();
    for (String query :
        new String[] {
          "?page=0",
          "?page=1000001",
          "?size=0",
          "?size=101",
          "?snapshot=-1",
          "?action=" + "A".repeat(41),
          "?actor=" + "A".repeat(256),
          "?from=" + later + "&until=" + earlier
        }) {
      mvc.perform(get(AUDIT + query).with(as("d", "DIRECTEUR"))).andExpect(status().isBadRequest());
    }
  }
}
