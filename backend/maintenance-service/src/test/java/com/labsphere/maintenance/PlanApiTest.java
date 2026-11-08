package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.maintenance.adapter.in.schedule.DeadlineJob;
import com.labsphere.maintenance.application.PlanService;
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
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;

@SpringBootTest
@AutoConfigureMockMvc
class PlanApiTest extends MaintenanceTestSupport {
  @Autowired private JdbcTemplate jdbc;
  @Autowired private PlanService plans;
  @Autowired private DeadlineJob job;
  @Autowired private Clock clock;

  @Test
  void createsUpdatesAndDeactivatesPlansWithOptimisticLocking() throws Exception {
    long equipmentId = equipment(pole);
    RequestPostProcessor manager = as("plan-manager", "RESPONSABLE_POLE", pole);
    JsonNode plan =
        read(
            createPlan(equipmentId, "2026-01-10", null, 90, manager)
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", etag(0))));
    long id = plan.get("id").asLong();
    assertThat(plan.get("code").asText()).matches("MAINT-\\d{4}-" + type + "-001");
    assertThat(plan.get("nextDate").asText()).isEqualTo("2026-04-10");
    assertThat(plan.get("pole").asText()).isEqualTo(pole);

    mvc.perform(
            put("/api/v1/maintenance-plans/{id}", id)
                .with(manager)
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    body(
                        Map.of(
                            "label",
                            "Vidange pompe",
                            "frequencyDays",
                            30,
                            "nextDate",
                            "2026-05-01"))))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", etag(1)))
        .andExpect(jsonPath("$.label").value("Vidange pompe"))
        .andExpect(jsonPath("$.nextDate").value("2026-05-01"));
    mvc.perform(
            put("/api/v1/maintenance-plans/{id}", id)
                .with(manager)
                .header("If-Match", etag(0))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("label", "x", "frequencyDays", 30, "nextDate", "2026-05-01"))))
        .andExpect(status().isConflict());
    mvc.perform(
            delete("/api/v1/maintenance-plans/{id}", id)
                .with(as("t", "TECHNICIEN", pole))
                .header("If-Match", etag(1)))
        .andExpect(status().isForbidden());
    mvc.perform(
            delete("/api/v1/maintenance-plans/{id}", id).with(manager).header("If-Match", etag(1)))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/maintenance-plans/{id}", id).with(as("u", "UTILISATEUR", pole)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.active").value(false));
    mvc.perform(
            delete("/api/v1/maintenance-plans/{id}", id).with(manager).header("If-Match", etag(2)))
        .andExpect(status().isConflict());
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM maintenance.audit_entries"
                    + " WHERE entity_type='MaintenancePlan' AND entity_id=?",
                Long.class,
                id))
        .isEqualTo(3);
  }

  @Test
  void enforcesPlanPermissionsAndInputs() throws Exception {
    long equipmentId = equipment(pole);
    createPlan(equipmentId, "2026-01-10", null, 30, as("t", "TECHNICIEN", pole))
        .andExpect(status().isForbidden());
    createPlan(equipmentId, "2026-01-10", null, 30, as("m", "RESPONSABLE_POLE", "AUTRE"))
        .andExpect(status().isForbidden());
    createPlan(equipmentId, null, null, 30, as("d", "DIRECTEUR"))
        .andExpect(status().isBadRequest());
    createPlan(equipmentId, "2026-01-10", null, 0, as("d", "DIRECTEUR"))
        .andExpect(status().isBadRequest());
    createPlan(424242, "2026-01-10", null, 30, as("d", "DIRECTEUR"))
        .andExpect(status().isBadRequest());
    long id =
        read(createPlan(equipmentId, "2026-01-10", null, 30, as("d", "DIRECTEUR")))
            .get("id")
            .asLong();
    mvc.perform(get("/api/v1/maintenance-plans/{id}", id).with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(
            get("/api/v1/maintenance-plans")
                .param("pole", pole)
                .with(as("u", "UTILISATEUR", "AUTRE")))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/maintenance-plans")
                .param("dueWithinDays", "400")
                .with(as("d", "DIRECTEUR")))
        .andExpect(status().isBadRequest());
  }

  @Test
  void deadlineScanRecordsEachDueDateOnceAndFiltersByWindow() throws Exception {
    LocalDate today = LocalDate.now(clock);
    RequestPostProcessor director = as("d", "DIRECTEUR");
    long overdue = planDue(today.minusDays(2), director);
    long soon = planDue(today.plusDays(5), director);
    long far = planDue(today.plusDays(90), director);

    mvc.perform(
            get("/api/v1/maintenance-plans")
                .param("pole", pole)
                .param("dueWithinDays", "30")
                .with(director))
        .andExpect(jsonPath("$.total").value(2))
        .andExpect(jsonPath("$.items[0].id").value(overdue));

    assertThat(plans.scanDeadlines(today)).isGreaterThanOrEqualTo(2);
    assertThat(plans.scanDeadlines(today)).isZero();
    assertThat(job.run()).isZero();
    assertThat(alertKinds(overdue)).containsExactly("OVERDUE");
    assertThat(alertKinds(soon)).containsExactly("DUE_SOON");
    assertThat(alertKinds(far)).isEmpty();
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM maintenance.outbox_events"
                    + " WHERE event_type='MaintenancePlan.OVERDUE.v1' AND aggregate_id=?",
                Long.class,
                overdue))
        .isEqualTo(1);
  }

  @Test
  void validatedPreventiveInterventionRestartsThePlanCycle() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long equipmentId = equipment(pole);
    RequestPostProcessor manager = as("prev-manager", "RESPONSABLE_POLE", pole);
    JsonNode plan = read(createPlan(equipmentId, null, today.plusDays(3).toString(), 30, manager));
    long planId = plan.get("id").asLong();

    long otherEquipment = equipment(pole);
    preventive(otherEquipment, planId, manager).andExpect(status().isBadRequest());
    preventive(equipmentId, planId, as("t", "TECHNICIEN", pole)).andExpect(status().isForbidden());
    long id =
        read(preventive(equipmentId, planId, manager).andExpect(status().isCreated()))
            .get("id")
            .asLong();
    step(id, "assignment", 0, manager, Map.of("technician", "prev-tech"));
    RequestPostProcessor technician = as("prev-tech", "TECHNICIEN", pole);
    step(id, "start", 1, technician, null);
    step(id, "resolution", 2, technician, Map.of("actionTaken", "Graissage et contrôle"));
    step(id, "validation", 3, manager, null);

    mvc.perform(get("/api/v1/maintenance-plans/{id}", planId).with(manager))
        .andExpect(jsonPath("$.lastDate").value(today.toString()))
        .andExpect(jsonPath("$.nextDate").value(today.plusDays(30).toString()))
        .andExpect(header().string("ETag", etag(1)));
  }

  @Test
  void providersAreListedCreatedAndUsableForAssignment() throws Exception {
    String name = "Prestataire " + UUID.randomUUID();
    RequestPostProcessor director = as("d", "DIRECTEUR");
    long providerId =
        read(mvc.perform(
                    post("/api/v1/maintenance-providers")
                        .with(director)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                            body(
                                Map.of(
                                    "name", name,
                                    "email", "sav@example.ma",
                                    "contractEnd", "2027-12-31"))))
                .andExpect(status().isCreated()))
            .get("id")
            .asLong();
    mvc.perform(
            post("/api/v1/maintenance-providers")
                .with(director)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("name", name))))
        .andExpect(status().isConflict());
    mvc.perform(
            post("/api/v1/maintenance-providers")
                .with(director)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("name", "X", "email", "invalid"))))
        .andExpect(status().isBadRequest());
    mvc.perform(
            post("/api/v1/maintenance-providers")
                .with(as("t", "TECHNICIEN", pole))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(Map.of("name", "Y"))))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/maintenance-providers/{id}", providerId).with(as("t", "TECHNICIEN", pole)))
        .andExpect(jsonPath("$.name").value(name))
        .andExpect(jsonPath("$.active").value(true));
    mvc.perform(get("/api/v1/maintenance-providers/{id}", 987_654_321L).with(director))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/maintenance-providers").param("size", "100").with(director))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/maintenance-providers").param("page", "0").with(director))
        .andExpect(status().isBadRequest());

    long id = declare(equipment(pole), director).get("id").asLong();
    step(id, "assignment", 0, director, Map.of("technician", "ext", "providerId", providerId));
    mvc.perform(get("/api/v1/interventions/{id}", id).with(director))
        .andExpect(jsonPath("$.providerId").value(providerId));
  }

  private long planDue(LocalDate next, RequestPostProcessor who) throws Exception {
    return read(createPlan(equipment(pole), null, next.toString(), 30, who)
            .andExpect(status().isCreated()))
        .get("id")
        .asLong();
  }

  private List<String> alertKinds(long planId) {
    return jdbc.queryForList(
        "SELECT nature FROM maintenance.plan_alertes WHERE plan_id=? ORDER BY nature",
        String.class,
        planId);
  }

  private ResultActions createPlan(
      long equipmentId, String last, String next, int frequency, RequestPostProcessor who)
      throws Exception {
    Map<String, Object> payload = new HashMap<>();
    payload.put("equipmentId", equipmentId);
    payload.put("label", "Maintenance préventive");
    payload.put("frequencyDays", frequency);
    payload.put("lastDate", last);
    payload.put("nextDate", next);
    return mvc.perform(
        post("/api/v1/maintenance-plans")
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(payload)));
  }

  private ResultActions preventive(long equipmentId, long planId, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post("/api/v1/interventions")
            .with(who)
            .header("Idempotency-Key", UUID.randomUUID())
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                body(
                    Map.of(
                        "equipmentId",
                        equipmentId,
                        "planId",
                        planId,
                        "type",
                        "PREVENTIVE",
                        "description",
                        "Maintenance planifiée"))));
  }

  private void step(long id, String action, long version, RequestPostProcessor who, Object payload)
      throws Exception {
    var request =
        post("/api/v1/interventions/{id}/" + action, id)
            .with(who)
            .header("If-Match", etag(version));
    if (payload != null) request.contentType(MediaType.APPLICATION_JSON).content(body(payload));
    mvc.perform(request).andExpect(status().isOk());
  }

  private JsonNode read(ResultActions result) throws Exception {
    return read(result.andReturn().getResponse().getContentAsString());
  }
}
