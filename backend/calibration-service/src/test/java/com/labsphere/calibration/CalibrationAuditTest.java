package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;

/** SCRUM-143: the calibration audit is readable only by Direction and Quality, never writable. */
@SpringBootTest
@AutoConfigureMockMvc
class CalibrationAuditTest extends CalibrationTestSupport {
  private static final String AUDIT = "/api/v1/audit/calibration";

  @Autowired Clock clock;

  /** Creates, measures then submits one calibration: three audited changes. */
  private long calibrationWithHistory() throws Exception {
    long equipmentId = equipment(pole);
    RequestPostProcessor technician = as("person-TECH", "TECHNICIEN", pole);
    String created =
        mvc.perform(
                post("/api/v1/calibrations")
                    .with(technician)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        body(
                            Map.of(
                                "equipmentId",
                                equipmentId,
                                "calibrationType",
                                "RAMAN",
                                "calibrationDate",
                                LocalDate.now(clock).toString()))))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    long id = json.readTree(created).get("id").asLong();
    mvc.perform(
            put("/api/v1/calibrations/{id}/measures", id)
                .with(technician)
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    body(
                        Map.of(
                            "measures",
                            List.of(
                                Map.of(
                                    "parameter",
                                    "Longueur d'onde",
                                    "referenceValue",
                                    "532",
                                    "measuredValue",
                                    "532.3",
                                    "tolerance",
                                    "0.5",
                                    "unit",
                                    "nm")),
                            "globalUncertainty",
                            "0.05"))))
        .andExpect(status().isOk());
    mvc.perform(
            post("/api/v1/calibrations/{id}/submission", id)
                .with(technician)
                .header("If-Match", etag(1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("certificateDocumentId", 77))))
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

  /** The audit table is shared with standards, plans and non-conformities using their own ids. */
  private List<JsonNode> calibrationEntries(JsonNode page, long id) {
    List<JsonNode> result = new java.util.ArrayList<>();
    page.get("items")
        .forEach(
            item -> {
              if ("Calibration".equals(item.get("entityType").asString())
                  && item.get("entityId").asLong() == id) result.add(item);
            });
    return result;
  }

  @Test
  void directionReadsEveryChangeNewestFirstWithBeforeAndAfter() throws Exception {
    long id = calibrationWithHistory();
    JsonNode page = read("?entityId=" + id, as("d", "DIRECTEUR"));
    assertThat(page.get("snapshot").asLong()).isPositive();
    List<JsonNode> items = calibrationEntries(page, id);
    assertThat(items).hasSize(3);

    JsonNode creation = items.get(2);
    assertThat(items.get(0).get("action").asString()).isEqualTo("EN_VALIDATION");
    assertThat(items.get(1).get("action").asString()).isEqualTo("MEASURES");
    assertThat(creation.get("action").asString()).isEqualTo("CREATE");
    assertThat(creation.get("service").asString()).isEqualTo("calibration");
    assertThat(creation.get("entityType").asString()).isEqualTo("Calibration");
    assertThat(creation.get("entityId").asLong()).isEqualTo(id);
    assertThat(creation.get("actor").asString()).isEqualTo("person-TECH");
    assertThat(creation.get("before").isNull()).isTrue();
    assertThat(creation.get("after").get("status").asString()).isEqualTo("BROUILLON");

    JsonNode measures = items.get(1);
    assertThat(measures.get("before").get("status").asString()).isEqualTo("BROUILLON");
    assertThat(measures.get("after").get("calibration").get("status").asString())
        .isEqualTo("SAISI");
    assertThat(measures.get("after").get("measures").get(0).get("parameter").asString())
        .isEqualTo("Longueur d'onde");

    JsonNode submission = items.get(0);
    assertThat(submission.get("before").get("status").asString()).isEqualTo("SAISI");
    assertThat(submission.get("after").get("status").asString()).isEqualTo("EN_VALIDATION");
  }

  @Test
  void aSnapshotKeepsLaterPagesStableWhileNewChangesArrive() throws Exception {
    calibrationWithHistory();
    JsonNode first = read("?size=2&page=1", as("q", "QUALITE"));
    long snapshot = first.get("snapshot").asLong();
    assertThat(first.get("items")).hasSize(2);
    assertThat(first.get("total").asLong()).isGreaterThanOrEqualTo(3);
    Set<Long> firstIds = new HashSet<>();
    first.get("items").forEach(item -> firstIds.add(item.get("id").asLong()));

    calibrationWithHistory(); // newer audit rows, outside the snapshot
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
    long id = calibrationWithHistory();
    String base = "?entityId=" + id;
    JsonNode measures = read(base + "&action=MEASURES", as("d", "DIRECTEUR"));
    assertThat(calibrationEntries(measures, id)).hasSize(1);
    measures
        .get("items")
        .forEach(i -> assertThat(i.get("action").asString()).isEqualTo("MEASURES"));
    JsonNode technician = read(base + "&actor=person-TECH", as("d", "DIRECTEUR"));
    assertThat(calibrationEntries(technician, id)).hasSize(3);
    technician
        .get("items")
        .forEach(i -> assertThat(i.get("actor").asString()).isEqualTo("person-TECH"));
    assertThat(read(base + "&actor=someone-else", as("d", "DIRECTEUR")).get("total").asLong())
        .isZero();
    Instant now = Instant.now();
    String past = now.minus(1, ChronoUnit.HOURS).toString();
    String future = now.plus(1, ChronoUnit.HOURS).toString();
    JsonNode window = read(base + "&from=" + past + "&until=" + future, as("d", "DIRECTEUR"));
    assertThat(calibrationEntries(window, id)).hasSize(3);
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
