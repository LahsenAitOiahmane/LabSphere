package com.labsphere.equipment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.application.EquipmentService;
import com.labsphere.equipment.application.EquipmentStore;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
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

/** SCRUM-143: the equipment audit is readable only by Direction and Quality, never writable. */
@SpringBootTest
@AutoConfigureMockMvc
class EquipmentAuditTest extends PostgresFixture {
  private static final java.util.concurrent.atomic.AtomicLong CODES =
      new java.util.concurrent.atomic.AtomicLong(
          100_000_000L + Math.abs(new java.util.Random().nextLong()) % 900_000_000L);
  private static final EquipmentActor DIRECTOR =
      new EquipmentActor("director", Set.of("DIRECTEUR"), Set.of());
  private static final String AUDIT = "/api/v1/audit/equipment";

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired EquipmentService service;
  @MockitoBean JwtDecoder decoder;
  private String pole;
  private String type;

  @BeforeEach
  void references() {
    String suffix = Long.toString(CODES.incrementAndGet(), 36).toUpperCase();
    pole = "P" + suffix;
    type = "T" + suffix;
    service.addReference(EquipmentStore.Catalog.POLES, pole, "Pôle test", DIRECTOR);
    service.addReference(EquipmentStore.Catalog.TYPES, type, "Type test", DIRECTOR);
  }

  private static RequestPostProcessor as(String subject, String role, String... poles) {
    return jwt()
        .jwt(j -> j.subject(subject).claim("pole_codes", Set.of(poles)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private String body(String name, String status) {
    return json.writeValueAsString(
        Map.of(
            "name",
            name,
            "pole",
            pole,
            "type",
            type,
            "status",
            status,
            "purchasePrice",
            new BigDecimal("123.45"),
            "manufacturer",
            "Test",
            "location",
            "Salle 1"));
  }

  private long create(String name) throws Exception {
    String response =
        mvc.perform(
                post("/api/v1/equipments")
                    .with(as("person-DIRECTEUR", "DIRECTEUR", pole))
                    .header("Idempotency-Key", UUID.randomUUID())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body(name, "FONCTIONNEL")))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response).get("id").asLong();
  }

  /** Creates, moves through two states then archives: four audited changes. */
  private long equipmentWithHistory() throws Exception {
    long id = create("Spectromètre");
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(as("person-RESPONSABLE", "RESPONSABLE_POLE", pole))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Spectromètre modifié", "HORS_SERVICE")))
        .andExpect(status().isOk());
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(as("person-DIRECTEUR", "DIRECTEUR", pole))
                .header("If-Match", "\"1\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Spectromètre réformé", "REFORME")))
        .andExpect(status().isOk());
    mvc.perform(
            delete("/api/v1/equipments/{id}", id)
                .with(as("person-DIRECTEUR", "DIRECTEUR", pole))
                .header("If-Match", "\"2\""))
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

  /** The audit table is shared by catalogs and equipments, whose ids are independent sequences. */
  private List<JsonNode> equipmentEntries(JsonNode page, long id) {
    List<JsonNode> result = new java.util.ArrayList<>();
    page.get("items")
        .forEach(
            item -> {
              if ("Equipment".equals(item.get("entityType").asString())
                  && item.get("entityId").asLong() == id) result.add(item);
            });
    return result;
  }

  @Test
  void directionReadsEveryChangeNewestFirstWithBeforeAndAfter() throws Exception {
    long id = equipmentWithHistory();
    JsonNode page = read("?entityId=" + id, as("d", "DIRECTEUR"));
    assertThat(page.get("snapshot").asLong()).isPositive();
    List<JsonNode> items = equipmentEntries(page, id);
    assertThat(items).hasSize(4);

    JsonNode creation = items.get(3);
    assertThat(items.get(0).get("action").asString()).isEqualTo("ARCHIVE");
    assertThat(items.get(1).get("action").asString()).isEqualTo("UPDATE");
    assertThat(items.get(2).get("action").asString()).isEqualTo("UPDATE");
    assertThat(creation.get("action").asString()).isEqualTo("CREATE");
    assertThat(creation.get("service").asString()).isEqualTo("equipment");
    assertThat(creation.get("entityType").asString()).isEqualTo("Equipment");
    assertThat(creation.get("entityId").asLong()).isEqualTo(id);
    assertThat(creation.get("actor").asString()).isEqualTo("person-DIRECTEUR");
    assertThat(creation.get("before").isNull()).isTrue();
    assertThat(creation.get("after").get("details").get("name").asString())
        .isEqualTo("Spectromètre");
    assertThat(creation.get("after").get("details").get("status").asString())
        .isEqualTo("FONCTIONNEL");

    JsonNode firstUpdate = items.get(2);
    assertThat(firstUpdate.get("actor").asString()).isEqualTo("person-RESPONSABLE");
    assertThat(firstUpdate.get("before").get("details").get("name").asString())
        .isEqualTo("Spectromètre");
    assertThat(firstUpdate.get("after").get("details").get("name").asString())
        .isEqualTo("Spectromètre modifié");
    assertThat(firstUpdate.get("after").get("details").get("status").asString())
        .isEqualTo("HORS_SERVICE");

    JsonNode reform = items.get(1);
    assertThat(reform.get("actor").asString()).isEqualTo("person-DIRECTEUR");
    assertThat(reform.get("before").get("details").get("status").asString())
        .isEqualTo("HORS_SERVICE");
    assertThat(reform.get("after").get("details").get("status").asString()).isEqualTo("REFORME");

    JsonNode archive = items.get(0);
    assertThat(archive.get("actor").asString()).isEqualTo("person-DIRECTEUR");
    assertThat(archive.get("before").get("archived").asBoolean()).isFalse();
    assertThat(archive.get("after").get("archived").asBoolean()).isTrue();
  }

  @Test
  void aSnapshotKeepsLaterPagesStableWhileNewChangesArrive() throws Exception {
    equipmentWithHistory();
    JsonNode first = read("?size=2&page=1", as("q", "QUALITE"));
    long snapshot = first.get("snapshot").asLong();
    assertThat(first.get("items")).hasSize(2);
    assertThat(first.get("total").asLong()).isGreaterThanOrEqualTo(3);
    Set<Long> firstIds = new java.util.HashSet<>();
    first.get("items").forEach(item -> firstIds.add(item.get("id").asLong()));

    equipmentWithHistory(); // newer audit rows, outside the snapshot
    JsonNode second = read("?size=2&page=2&snapshot=" + snapshot, as("q", "QUALITE"));
    assertThat(second.get("total").asLong()).isEqualTo(first.get("total").asLong());
    assertThat(second.get("snapshot").asLong()).isEqualTo(snapshot);
    assertThat(second.get("items")).hasSize(2);
    second
        .get("items")
        .forEach(item -> assertThat(firstIds).doesNotContain(item.get("id").asLong()));
  }

  @Test
  void filtersByActorActionEntityAndPeriod() throws Exception {
    long id = equipmentWithHistory();
    String base = "?entityId=" + id;
    JsonNode updates = read(base + "&action=UPDATE", as("d", "DIRECTEUR"));
    assertThat(equipmentEntries(updates, id)).hasSize(2);
    updates.get("items").forEach(i -> assertThat(i.get("action").asString()).isEqualTo("UPDATE"));
    JsonNode manager = read(base + "&actor=person-RESPONSABLE", as("d", "DIRECTEUR"));
    assertThat(equipmentEntries(manager, id)).hasSize(1);
    manager
        .get("items")
        .forEach(i -> assertThat(i.get("actor").asString()).isEqualTo("person-RESPONSABLE"));
    JsonNode director = read(base + "&actor=person-DIRECTEUR", as("d", "DIRECTEUR"));
    assertThat(equipmentEntries(director, id)).hasSize(3);
    director
        .get("items")
        .forEach(i -> assertThat(i.get("actor").asString()).isEqualTo("person-DIRECTEUR"));
    assertThat(read(base + "&actor=someone-else", as("d", "DIRECTEUR")).get("total").asLong())
        .isZero();
    Instant now = Instant.now();
    String past = now.minus(1, ChronoUnit.HOURS).toString();
    String future = now.plus(1, ChronoUnit.HOURS).toString();
    JsonNode window = read(base + "&from=" + past + "&until=" + future, as("d", "DIRECTEUR"));
    assertThat(equipmentEntries(window, id)).hasSize(4);
    assertThat(read(base + "&from=" + future, as("d", "DIRECTEUR")).get("items")).isEmpty();
  }

  @Test
  void onlyDirectionAndQualityMayReadTheAudit() throws Exception {
    mvc.perform(get(AUDIT).with(as("t", "TECHNICIEN", pole))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("m", "RESPONSABLE_POLE", pole)))
        .andExpect(status().isForbidden());
    mvc.perform(get(AUDIT).with(as("u", "UTILISATEUR", pole))).andExpect(status().isForbidden());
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
