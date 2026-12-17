package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;

/** SCRUM-143: the maintenance audit is readable only by Direction and Quality, never writable. */
@SpringBootTest
@AutoConfigureMockMvc
class MaintenanceAuditTest extends MaintenanceTestSupport {
  private static final String AUDIT = "/api/v1/audit/maintenance";

  /** Declares, assigns then starts one intervention: three audited changes. */
  private long interventionWithHistory() throws Exception {
    long id =
        declare(equipment(pole), as("person-UTILISATEUR", "UTILISATEUR", pole)).get("id").asLong();
    mvc.perform(
            post("/api/v1/interventions/{id}/assignment", id)
                .with(as("person-MANAGER", "RESPONSABLE_POLE", pole))
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("technician", "tech-1"))))
        .andExpect(status().isOk());
    mvc.perform(
            post("/api/v1/interventions/{id}/start", id)
                .with(as("tech-1", "TECHNICIEN", pole))
                .header("If-Match", etag(1)))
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

  /** The audit table is shared by plans, providers and interventions with independent ids. */
  private List<JsonNode> interventionEntries(JsonNode page, long id) {
    List<JsonNode> result = new java.util.ArrayList<>();
    page.get("items")
        .forEach(
            item -> {
              if ("Intervention".equals(item.get("entityType").asString())
                  && item.get("entityId").asLong() == id) result.add(item);
            });
    return result;
  }

  @Test
  void directionReadsEveryChangeNewestFirstWithBeforeAndAfter() throws Exception {
    long id = interventionWithHistory();
    JsonNode page = read("?entityId=" + id, as("d", "DIRECTEUR"));
    assertThat(page.get("snapshot").asLong()).isPositive();
    List<JsonNode> items = interventionEntries(page, id);
    assertThat(items).hasSize(3);

    JsonNode creation = items.get(2);
    assertThat(items.get(0).get("action").asString()).isEqualTo("EN_COURS");
    assertThat(items.get(1).get("action").asString()).isEqualTo("PRISE_EN_CHARGE");
    assertThat(creation.get("action").asString()).isEqualTo("CREATE");
    assertThat(creation.get("service").asString()).isEqualTo("maintenance");
    assertThat(creation.get("entityType").asString()).isEqualTo("Intervention");
    assertThat(creation.get("entityId").asLong()).isEqualTo(id);
    assertThat(creation.get("actor").asString()).isEqualTo("person-UTILISATEUR");
    assertThat(creation.get("before").isNull()).isTrue();
    assertThat(creation.get("after").get("status").asString()).isEqualTo("DECLAREE");

    JsonNode assignment = items.get(1);
    assertThat(assignment.get("actor").asString()).isEqualTo("person-MANAGER");
    assertThat(assignment.get("before").get("status").asString()).isEqualTo("DECLAREE");
    assertThat(assignment.get("after").get("status").asString()).isEqualTo("PRISE_EN_CHARGE");
    assertThat(assignment.get("after").get("technician").asString()).isEqualTo("tech-1");

    JsonNode start = items.get(0);
    assertThat(start.get("actor").asString()).isEqualTo("tech-1");
    assertThat(start.get("before").get("status").asString()).isEqualTo("PRISE_EN_CHARGE");
    assertThat(start.get("after").get("status").asString()).isEqualTo("EN_COURS");
  }

  @Test
  void aSnapshotKeepsLaterPagesStableWhileNewChangesArrive() throws Exception {
    interventionWithHistory();
    JsonNode first = read("?size=2&page=1", as("q", "QUALITE"));
    long snapshot = first.get("snapshot").asLong();
    assertThat(first.get("items")).hasSize(2);
    assertThat(first.get("total").asLong()).isGreaterThanOrEqualTo(3);
    Set<Long> firstIds = new HashSet<>();
    first.get("items").forEach(item -> firstIds.add(item.get("id").asLong()));

    interventionWithHistory(); // newer audit rows, outside the snapshot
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
    long id = interventionWithHistory();
    String base = "?entityId=" + id;
    JsonNode assignment = read(base + "&action=PRISE_EN_CHARGE", as("d", "DIRECTEUR"));
    assertThat(interventionEntries(assignment, id)).hasSize(1);
    assignment
        .get("items")
        .forEach(i -> assertThat(i.get("action").asString()).isEqualTo("PRISE_EN_CHARGE"));
    JsonNode manager = read(base + "&actor=person-MANAGER", as("d", "DIRECTEUR"));
    assertThat(interventionEntries(manager, id)).hasSize(1);
    manager
        .get("items")
        .forEach(i -> assertThat(i.get("actor").asString()).isEqualTo("person-MANAGER"));
    JsonNode declarant = read(base + "&actor=person-UTILISATEUR", as("d", "DIRECTEUR"));
    assertThat(interventionEntries(declarant, id)).hasSize(1);
    declarant
        .get("items")
        .forEach(i -> assertThat(i.get("actor").asString()).isEqualTo("person-UTILISATEUR"));
    assertThat(read(base + "&actor=someone-else", as("d", "DIRECTEUR")).get("total").asLong())
        .isZero();
    Instant now = Instant.now();
    String past = now.minus(1, ChronoUnit.HOURS).toString();
    String future = now.plus(1, ChronoUnit.HOURS).toString();
    JsonNode window = read(base + "&from=" + past + "&until=" + future, as("d", "DIRECTEUR"));
    assertThat(interventionEntries(window, id)).hasSize(3);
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
