package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.calibration.adapter.in.schedule.DailyCalibrationJob;
import com.labsphere.calibration.application.PlanService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;

@SpringBootTest
@AutoConfigureMockMvc
class QualityAndPlanApiTest extends CalibrationTestSupport {
  private static final RequestPostProcessor QUALITY = as("quality-9", "QUALITE");
  @Autowired private JdbcTemplate jdbc;
  @Autowired private PlanService plans;
  @Autowired private DailyCalibrationJob job;
  @Autowired private Clock clock;

  @Test
  void nonConformityRunsTheFullCapaCycleAndReleasesTheEquipment() throws Exception {
    long equipmentId = equipment(pole);
    RequestPostProcessor manager = as("mgr-9", "RESPONSABLE_POLE", pole);
    JsonNode nc =
        read(
            open(equipmentId, "AUDIT", "CRITIQUE", null, manager)
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", etag(0))));
    long id = nc.get("id").asLong();
    assertThat(nc.get("status").asText()).isEqualTo("OUVERTE");
    assertThat(nc.get("openedBy").asText()).isEqualTo("mgr-9");
    light(equipmentId, "ROUGE");

    step(id, "analysis", 0, manager, Map.of("cause", "c", "impact", "i"))
        .andExpect(status().isForbidden());
    step(id, "treatment", 0, QUALITY, null).andExpect(status().isUnprocessableEntity());
    step(id, "analysis", 0, QUALITY, Map.of("cause", "Joint usé", "impact", "Lots 12 à 15"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("EN_ANALYSE"));
    step(id, "treatment", 1, QUALITY, null).andExpect(status().isUnprocessableEntity());
    long action =
        read(addAction(id, "tech-9", QUALITY)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.done").value(false)))
            .get("id")
            .asLong();
    addAction(id, "tech-9", manager).andExpect(status().isForbidden());
    step(id, "treatment", 1, QUALITY, null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACTIONS_EN_COURS"));
    step(id, "verification-request", 2, QUALITY, null).andExpect(status().isUnprocessableEntity());
    complete(id, action, as("someone", "TECHNICIEN", pole)).andExpect(status().isForbidden());
    complete(id, action, as("tech-9", "TECHNICIEN", pole))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.done").value(true))
        .andExpect(jsonPath("$.doneBy").value("tech-9"));
    complete(id, action, QUALITY).andExpect(status().isConflict());
    complete(id, 987654321L, QUALITY).andExpect(status().isNotFound());
    step(id, "verification-request", 2, QUALITY, null)
        .andExpect(jsonPath("$.status").value("VERIFICATION"));
    step(id, "verification", 3, QUALITY, Map.of("effective", false))
        .andExpect(jsonPath("$.status").value("ACTIONS_EN_COURS"));
    step(id, "verification-request", 4, QUALITY, null).andExpect(status().isOk());
    step(id, "verification", 5, manager, Map.of("effective", true))
        .andExpect(status().isForbidden());
    step(id, "verification", 5, QUALITY, Map.of("effective", true))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("CLOTUREE"))
        .andExpect(jsonPath("$.closedBy").value("quality-9"));
    light(equipmentId, "VERT");
    mvc.perform(get("/api/v1/non-conformities/{id}/actions", id).with(as("u", "UTILISATEUR", pole)))
        .andExpect(jsonPath("$.length()").value(1));
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM calibration.audit_entries"
                    + " WHERE entity_type='NonConformity' AND entity_id=?",
                Long.class,
                id))
        .isEqualTo(7);
  }

  @Test
  void nonConformityOpeningIsValidatedAndScoped() throws Exception {
    long equipmentId = equipment(pole);
    open(equipmentId, "AUDIT", "MINEURE", null, as("t", "TECHNICIEN", pole))
        .andExpect(status().isForbidden());
    open(equipmentId, "ETALONNAGE", "MINEURE", null, QUALITY).andExpect(status().isBadRequest());
    open(equipmentId, "ETALONNAGE", "MINEURE", 987654321L, QUALITY)
        .andExpect(status().isBadRequest());
    open(424242, "AUDIT", "MINEURE", null, QUALITY).andExpect(status().isBadRequest());
    long id = read(open(equipmentId, "MAINTENANCE", "MINEURE", null, QUALITY)).get("id").asLong();
    light(equipmentId, "ORANGE");
    mvc.perform(get("/api/v1/non-conformities/{id}", id).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(
            get("/api/v1/non-conformities")
                .param("pole", pole)
                .with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/non-conformities")
                .param("pole", pole)
                .param("status", "OUVERTE")
                .with(as("u", "UTILISATEUR", pole)))
        .andExpect(jsonPath("$.total").value(1));
    mvc.perform(
            get("/api/v1/equipment-status/{id}", equipmentId).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isNotFound());
  }

  @Test
  void plansAreManagedWithLockingAndFeedDeadlinesAndTheDailyJob() throws Exception {
    LocalDate today = LocalDate.now(clock);
    RequestPostProcessor manager = as("mgr-p", "RESPONSABLE_POLE", pole);
    long expiredEquipment = equipment(pole);
    long expired = plan(expiredEquipment, today.minusDays(3), manager);
    long soon = plan(equipment(pole), today.plusDays(10), manager);
    long far = plan(equipment(pole), today.plusDays(120), manager);
    light(expiredEquipment, "ROUGE");

    mvc.perform(
            get("/api/v1/calibration-plans")
                .param("pole", pole)
                .param("dueWithinDays", "30")
                .with(as("u", "UTILISATEUR", pole)))
        .andExpect(jsonPath("$.total").value(2))
        .andExpect(jsonPath("$.items[0].id").value(expired));
    assertThat(plans.scanDeadlines(today)).isGreaterThanOrEqualTo(2);
    assertThat(plans.scanDeadlines(today)).isZero();
    assertThat(job.run()).isZero();
    assertThat(kinds(expired)).containsExactly("EXPIRED");
    assertThat(kinds(soon)).containsExactly("DUE_SOON");
    assertThat(kinds(far)).isEmpty();

    Map<String, Object> update = planBody(0, today.plusDays(200));
    update.remove("equipmentId");
    mvc.perform(
            put("/api/v1/calibration-plans/{id}", expired)
                .with(manager)
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(update)))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", etag(1)));
    light(expiredEquipment, "VERT");
    mvc.perform(
            put("/api/v1/calibration-plans/{id}", expired)
                .with(manager)
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(update)))
        .andExpect(status().isConflict());
    mvc.perform(
            delete("/api/v1/calibration-plans/{id}", soon)
                .with(as("t", "TECHNICIEN", pole))
                .header("If-Match", etag(0)))
        .andExpect(status().isForbidden());
    mvc.perform(
            delete("/api/v1/calibration-plans/{id}", soon)
                .with(manager)
                .header("If-Match", etag(0)))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/calibration-plans/{id}", soon).with(manager))
        .andExpect(jsonPath("$.active").value(false));
    mvc.perform(
            delete("/api/v1/calibration-plans/{id}", soon)
                .with(manager)
                .header("If-Match", etag(1)))
        .andExpect(status().isConflict());

    createPlan(planBody(equipment(pole), today), as("t", "TECHNICIEN", pole))
        .andExpect(status().isForbidden());
    createPlan(planBody(equipment(pole), today), as("m", "RESPONSABLE_POLE", "AUTRE"))
        .andExpect(status().isForbidden());
    Map<String, Object> badStandard = planBody(equipment(pole), today);
    badStandard.put("standardId", 987654321L);
    createPlan(badStandard, manager).andExpect(status().isBadRequest());
    Map<String, Object> negative = planBody(equipment(pole), today);
    negative.put("tolerance", "-1");
    createPlan(negative, manager).andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/calibration-plans/{id}", far).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/calibration-plans").param("dueWithinDays", "999").with(QUALITY))
        .andExpect(status().isBadRequest());
  }

  private List<String> kinds(long planId) {
    return jdbc.queryForList(
        "SELECT nature FROM calibration.plan_alertes WHERE plan_id=? ORDER BY nature",
        String.class,
        planId);
  }

  private void light(long equipmentId, String expected) throws Exception {
    mvc.perform(get("/api/v1/equipment-status/{id}", equipmentId).with(QUALITY))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.light").value(expected));
  }

  private Map<String, Object> planBody(long equipmentId, LocalDate due) {
    Map<String, Object> body = new HashMap<>();
    body.put("equipmentId", equipmentId);
    body.put("calibrationType", type);
    body.put("parameter", "Température");
    body.put("tolerance", "0.2");
    body.put("unit", "°C");
    body.put("periodicityDays", 180);
    body.put("nextDueDate", due.toString());
    return body;
  }

  private long plan(long equipmentId, LocalDate due, RequestPostProcessor who) throws Exception {
    return read(createPlan(planBody(equipmentId, due), who).andExpect(status().isCreated()))
        .get("id")
        .asLong();
  }

  private ResultActions createPlan(Map<String, Object> payload, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post("/api/v1/calibration-plans")
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(payload)));
  }

  private ResultActions open(
      long equipmentId, String origin, String gravity, Long calibrationId, RequestPostProcessor who)
      throws Exception {
    Map<String, Object> payload = new HashMap<>();
    payload.put("equipmentId", equipmentId);
    payload.put("origin", origin);
    payload.put("gravity", gravity);
    payload.put("calibrationId", calibrationId);
    payload.put("description", "Écart constaté");
    return mvc.perform(
        post("/api/v1/non-conformities")
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(payload)));
  }

  private ResultActions addAction(long id, String responsible, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post("/api/v1/non-conformities/{id}/actions", id)
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                body(
                    Map.of(
                        "type", "CORRECTIVE",
                        "description", "Remplacer le joint",
                        "responsible", responsible))));
  }

  private ResultActions complete(long id, long action, RequestPostProcessor who) throws Exception {
    return mvc.perform(
        post("/api/v1/non-conformities/{id}/actions/{action}/completion", id, action).with(who));
  }

  private ResultActions step(
      long id, String action, long version, RequestPostProcessor who, Object payload)
      throws Exception {
    var request =
        post("/api/v1/non-conformities/{id}/" + action, id)
            .with(who)
            .header("If-Match", etag(version));
    if (payload != null) request.contentType(MediaType.APPLICATION_JSON).content(body(payload));
    return mvc.perform(request);
  }

  private JsonNode read(ResultActions result) throws Exception {
    return read(result.andReturn().getResponse().getContentAsString());
  }
}
