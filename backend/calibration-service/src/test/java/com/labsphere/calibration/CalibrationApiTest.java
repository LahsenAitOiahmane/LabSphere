package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;

@SpringBootTest
@AutoConfigureMockMvc
class CalibrationApiTest extends CalibrationTestSupport {
  private static final RequestPostProcessor QUALITY = as("quality-1", "QUALITE");
  @Autowired private JdbcTemplate jdbc;
  @Autowired private Clock clock;

  @Test
  void conformingCalibrationIsSignedReschedulesItsPlanAndTurnsGreen() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long equipmentId = equipment(pole);
    long standard = standard(today.plusDays(200));
    RequestPostProcessor technician = as("op-1", "TECHNICIEN", pole);
    long plan = plan(equipmentId, standard, today.plusDays(5), as("mgr", "RESPONSABLE_POLE", pole));
    lightOf(equipmentId).andExpect(jsonPath("$.light").value("ORANGE"));

    JsonNode created =
        read(create(equipmentId, plan, null, today, technician).andExpect(status().isCreated()));
    long id = created.get("id").asLong();
    assertThat(created.get("code").asText()).matches("CAL-\\d{4}-" + type + "-\\d{3}");
    assertThat(created.get("standardId").asLong()).isEqualTo(standard);
    assertThat(created.get("operator").asText()).isEqualTo("op-1");

    measures(id, 0, technician, List.of(point("532", "532.3", "0.5"), point("785", "784.8", "0.5")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("SAISI"));
    measures(id, 1, technician, List.of(point("532", "532.2", "0.5")))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", etag(2)));
    mvc.perform(get("/api/v1/calibrations/{id}/measures", id).with(technician))
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].deviation").value(0.2))
        .andExpect(jsonPath("$[0].conforming").value(true));
    command(id, "submission", 2, technician, Map.of("certificateDocumentId", 77))
        .andExpect(jsonPath("$.status").value("EN_VALIDATION"));
    measures(id, 3, technician, List.of(point("1", "1", "1")))
        .andExpect(status().isUnprocessableEntity());
    command(id, "decision", 3, technician, Map.of("decision", "CONFORME"))
        .andExpect(status().isForbidden());
    command(id, "decision", 3, QUALITY, Map.of("decision", "CONFORME"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("VALIDE"))
        .andExpect(jsonPath("$.decidedBy").value("quality-1"))
        .andExpect(jsonPath("$.nextDate").value(today.plusDays(365).toString()))
        .andExpect(jsonPath("$.signatureHash").isNotEmpty());

    mvc.perform(get("/api/v1/calibrations/{id}/signature", id).with(technician))
        .andExpect(jsonPath("$.valid").value(true));
    mvc.perform(get("/api/v1/calibration-plans/{id}", plan).with(technician))
        .andExpect(jsonPath("$.nextDueDate").value(today.plusDays(365).toString()));
    lightOf(equipmentId)
        .andExpect(jsonPath("$.light").value("VERT"))
        .andExpect(jsonPath("$.reasons.length()").value(0));
    assertThat(events(id, "EtalonnageValide.v1")).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM calibration.outbox_events"
                    + " WHERE event_type='StatutEquipementChange.v1' AND aggregate_id=?",
                Long.class,
                equipmentId))
        .isEqualTo(2);

    // Evidence is immutable; any change to signed content is detected.
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "UPDATE calibration.etalonnage_mesures SET valeur_mesuree=1 WHERE etalonnage_id=?",
                    id))
        .isInstanceOf(DataAccessException.class);
    jdbc.update("UPDATE calibration.etalonnages SET incertitude_globale=9 WHERE id=?", id);
    mvc.perform(get("/api/v1/calibrations/{id}/signature", id).with(QUALITY))
        .andExpect(jsonPath("$.valid").value(false));
  }

  @Test
  void outOfToleranceCalibrationCannotBeConformAndOpensANonConformity() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long equipmentId = equipment(pole);
    RequestPostProcessor manager = as("mgr-2", "RESPONSABLE_POLE", pole);
    long id = read(create(equipmentId, null, "RAMAN", today, manager)).get("id").asLong();
    measures(id, 0, manager, List.of(point("10", "11", "0.5"))).andExpect(status().isOk());
    command(id, "submission", 1, manager, Map.of("certificateDocumentId", 5))
        .andExpect(status().isOk());
    command(id, "decision", 2, QUALITY, Map.of("decision", "CONFORME"))
        .andExpect(status().isUnprocessableEntity());
    command(id, "decision", 2, QUALITY, Map.of("decision", "NON_CONFORME"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("NON_CONFORME"))
        .andExpect(jsonPath("$.conformity").value("NON_CONFORME"));

    JsonNode found =
        read(
            mvc.perform(
                    get("/api/v1/non-conformities")
                        .param("equipmentId", Long.toString(equipmentId))
                        .with(manager))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].origin").value("ETALONNAGE"))
                .andExpect(jsonPath("$.items[0].gravity").value("MAJEURE"))
                .andExpect(jsonPath("$.items[0].calibrationId").value(id)));
    assertThat(found.get("items").get(0).get("code").asText()).matches("NC-\\d{4}-\\d{3}");
    lightOf(equipmentId)
        .andExpect(jsonPath("$.light").value("ROUGE"))
        .andExpect(jsonPath("$.reasons[0]").value("LAST_CALIBRATION_NON_CONFORME"))
        .andExpect(jsonPath("$.reasons[1]").value("BLOCKING_NON_CONFORMITY"));
    assertThat(events(id, "EtalonnageNonConforme.v1")).isEqualTo(1);
  }

  @Test
  void operatorCannotSignAndInputsAreValidated() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long equipmentId = equipment(pole);
    // Quality may record a calibration, but then someone else from Quality must decide it.
    long id = read(create(equipmentId, null, "PH", today, QUALITY)).get("id").asLong();
    command(id, "submission", 0, QUALITY, Map.of("certificateDocumentId", 9))
        .andExpect(status().isUnprocessableEntity());
    measures(id, 0, QUALITY, List.of()).andExpect(status().isBadRequest());
    measures(id, 0, QUALITY, List.of(point("7", "7.01", "0.05"))).andExpect(status().isOk());
    command(id, "submission", 1, QUALITY, Map.of()).andExpect(status().isBadRequest());
    command(id, "submission", 0, QUALITY, Map.of("certificateDocumentId", 9))
        .andExpect(status().isConflict());
    command(id, "submission", 1, QUALITY, Map.of("certificateDocumentId", 9))
        .andExpect(status().isOk());
    command(id, "decision", 2, QUALITY, Map.of("decision", "CONFORME"))
        .andExpect(status().isForbidden());
    command(id, "decision", 2, as("quality-2", "QUALITE"), Map.of("decision", "NON_EVALUE"))
        .andExpect(status().isBadRequest());
    command(id, "decision", 2, as("quality-2", "QUALITE"), Map.of("decision", "CONFORME"))
        .andExpect(status().isOk());
    mvc.perform(
            get(
                    "/api/v1/calibrations/{id}/signature",
                    read(create(equipmentId, null, "PH", today, QUALITY)).get("id").asLong())
                .with(QUALITY))
        .andExpect(status().isUnprocessableEntity());

    create(equipmentId, null, "PH", today.plusDays(1), QUALITY).andExpect(status().isBadRequest());
    create(equipmentId, null, null, today, QUALITY).andExpect(status().isBadRequest());
    create(equipmentId, null, "ph", today, QUALITY).andExpect(status().isBadRequest());
    create(424242, null, "PH", today, QUALITY).andExpect(status().isBadRequest());
    create(equipment(pole, true), null, "PH", today, QUALITY).andExpect(status().isConflict());
    long expired = standard(today.minusDays(1));
    Map<String, Object> withStandard = draftBody(equipmentId, null, "PH", today);
    withStandard.put("standardId", expired);
    postJson("/api/v1/calibrations", withStandard, QUALITY).andExpect(status().isBadRequest());
    long otherEquipmentPlan = plan(equipment(pole), null, today.plusDays(90), QUALITY);
    create(equipmentId, otherEquipmentPlan, null, today, QUALITY)
        .andExpect(status().isBadRequest());
    create(equipmentId, null, "PH", null, QUALITY).andExpect(status().isBadRequest());
  }

  @Test
  void permissionsAndScopeAreEnforced() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long equipmentId = equipment(pole);
    long id =
        read(create(equipmentId, null, "PH", today, as("t", "TECHNICIEN", pole)))
            .get("id")
            .asLong();
    mvc.perform(get("/api/v1/calibrations")).andExpect(status().isUnauthorized());
    create(equipmentId, null, "PH", today, as("u", "UTILISATEUR", pole))
        .andExpect(status().isForbidden());
    create(equipmentId, null, "PH", today, as("t", "TECHNICIEN", "AUTRE"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/calibrations/{id}", id).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/calibrations/{id}", id).with(as("u", "UTILISATEUR", pole)))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", etag(0)));
    measures(id, 0, as("u", "UTILISATEUR", pole), List.of(point("1", "1", "1")))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/calibrations").param("pole", pole).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/calibrations")
                .param("pole", pole)
                .param("status", "BROUILLON")
                .with(QUALITY))
        .andExpect(jsonPath("$.total").value(1));
    mvc.perform(get("/api/v1/calibrations").param("size", "0").with(QUALITY))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/equipment-status/{id}", 987654321L).with(QUALITY))
        .andExpect(status().isNotFound());

    postJson(
            "/api/v1/calibration-standards",
            Map.of(
                "reference",
                "X-" + UUID.randomUUID(),
                "designation",
                "x",
                "validUntil",
                "2030-01-01"),
            as("m", "RESPONSABLE_POLE", pole))
        .andExpect(status().isForbidden());
    String reference = "STD-" + UUID.randomUUID();
    postJson(
            "/api/v1/calibration-standards",
            Map.of("reference", reference, "designation", "Masse", "validUntil", "2030-01-01"),
            as("d", "DIRECTEUR"))
        .andExpect(status().isCreated());
    postJson(
            "/api/v1/calibration-standards",
            Map.of("reference", reference, "designation", "Masse", "validUntil", "2030-01-01"),
            as("d", "DIRECTEUR"))
        .andExpect(status().isConflict());
    mvc.perform(get("/api/v1/calibration-standards").with(as("u", "UTILISATEUR", pole)))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/calibration-standards/{id}", 987654321L).with(QUALITY))
        .andExpect(status().isNotFound());
  }

  private long standard(LocalDate validUntil) throws Exception {
    Map<String, Object> body = new HashMap<>();
    body.put("reference", "STD-" + UUID.randomUUID());
    body.put("designation", "Lampe néon");
    body.put("validUntil", validUntil.toString());
    return read(postJson("/api/v1/calibration-standards", body, QUALITY)
            .andExpect(status().isCreated()))
        .get("id")
        .asLong();
  }

  private long plan(long equipmentId, Long standardId, LocalDate due, RequestPostProcessor who)
      throws Exception {
    Map<String, Object> body = new HashMap<>();
    body.put("equipmentId", equipmentId);
    body.put("calibrationType", type);
    body.put("parameter", "Longueur d’onde");
    body.put("standardId", standardId);
    body.put("tolerance", "0.5");
    body.put("unit", "nm");
    body.put("periodicityDays", 365);
    body.put("nextDueDate", due.toString());
    return read(postJson("/api/v1/calibration-plans", body, who).andExpect(status().isCreated()))
        .get("id")
        .asLong();
  }

  private Map<String, Object> draftBody(
      long equipmentId, Long planId, String calibrationType, LocalDate date) {
    Map<String, Object> body = new HashMap<>();
    body.put("equipmentId", equipmentId);
    body.put("planId", planId);
    body.put("calibrationType", calibrationType);
    body.put("calibrationDate", date == null ? null : date.toString());
    return body;
  }

  private ResultActions create(
      long equipmentId,
      Long planId,
      String calibrationType,
      LocalDate date,
      RequestPostProcessor who)
      throws Exception {
    return postJson(
        "/api/v1/calibrations", draftBody(equipmentId, planId, calibrationType, date), who);
  }

  private ResultActions measures(
      long id, long version, RequestPostProcessor who, List<Map<String, Object>> points)
      throws Exception {
    return mvc.perform(
        put("/api/v1/calibrations/{id}/measures", id)
            .with(who)
            .header("If-Match", etag(version))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(Map.of("measures", points, "globalUncertainty", "0.05"))));
  }

  private ResultActions command(
      long id, String action, long version, RequestPostProcessor who, Object payload)
      throws Exception {
    return mvc.perform(
        post("/api/v1/calibrations/{id}/" + action, id)
            .with(who)
            .header("If-Match", etag(version))
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(payload)));
  }

  private ResultActions lightOf(long equipmentId) throws Exception {
    return mvc.perform(get("/api/v1/equipment-status/{id}", equipmentId).with(QUALITY))
        .andExpect(status().isOk());
  }

  private ResultActions postJson(String url, Object payload, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post(url).with(who).contentType(MediaType.APPLICATION_JSON).content(body(payload)));
  }

  private long events(long aggregateId, String type) {
    return jdbc.queryForObject(
        "SELECT count(*) FROM calibration.outbox_events WHERE event_type=? AND aggregate_id=?",
        Long.class,
        type,
        aggregateId);
  }

  private static Map<String, Object> point(String reference, String measured, String tolerance) {
    return Map.of(
        "parameter", "λ " + reference,
        "referenceValue", reference,
        "measuredValue", measured,
        "tolerance", tolerance,
        "unit", "nm");
  }

  private JsonNode read(ResultActions result) throws Exception {
    return read(result.andReturn().getResponse().getContentAsString());
  }
}
