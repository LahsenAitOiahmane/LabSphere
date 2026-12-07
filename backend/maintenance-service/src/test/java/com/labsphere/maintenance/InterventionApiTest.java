package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.maintenance.domain.MaintenanceException;
import java.time.Instant;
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
class InterventionApiTest extends MaintenanceTestSupport {
  @Autowired private JdbcTemplate jdbc;

  @Test
  void fullWorkflowRecordsHistoryPartsAuditAndEvents() throws Exception {
    long equipmentId = equipment(pole);
    JsonNode created = declare(equipmentId, as("user-1", "UTILISATEUR", pole));
    long id = created.get("id").asLong();
    assertThat(created.get("code").asText()).matches("INT-\\d{4}-\\d{4}");
    assertThat(created.get("status").asText()).isEqualTo("DECLAREE");
    assertThat(created.get("pole").asText()).isEqualTo(pole);
    RequestPostProcessor manager = as("manager-1", "RESPONSABLE_POLE", pole);
    RequestPostProcessor technician = as("tech-1", "TECHNICIEN", pole);

    command(id, "assignment", 0, manager, Map.of("technician", "tech-1"))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", etag(1)))
        .andExpect(jsonPath("$.status").value("PRISE_EN_CHARGE"))
        .andExpect(jsonPath("$.technician").value("tech-1"));
    command(id, "start", 1, technician, null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("EN_COURS"))
        .andExpect(jsonPath("$.startedAt").isNotEmpty());
    command(
            id,
            "resolution",
            2,
            technician,
            Map.of(
                "actionTaken",
                "Lampe deutérium remplacée",
                "cost",
                "150.00",
                "downtimeHours",
                "6.5",
                "parts",
                List.of(Map.of("productId", 77, "reference", "LMP-D2", "quantity", "1"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("RESOLUE"))
        .andExpect(jsonPath("$.cost").value(150.0));
    // The technician who did the work cannot validate it, even as a manager would.
    command(id, "validation", 3, technician, null).andExpect(status().isForbidden());
    command(id, "rejection", 3, manager, Map.of("comment", "Joindre le rapport de test"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("EN_COURS"));
    command(id, "resolution", 4, technician, Map.of("actionTaken", "Rapport de test joint"))
        .andExpect(status().isOk());
    command(id, "validation", 5, manager, Map.of("comment", "Conforme"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("VALIDEE"))
        .andExpect(jsonPath("$.validatedBy").value("manager-1"))
        .andExpect(jsonPath("$.resolvedBy").value("tech-1"))
        .andExpect(jsonPath("$.returnedToServiceAt").isNotEmpty());

    mvc.perform(get("/api/v1/interventions/{id}/history", id).with(technician))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(7))
        .andExpect(jsonPath("$[0].to").value("DECLAREE"))
        .andExpect(jsonPath("$[4].comment").value("Joindre le rapport de test"))
        .andExpect(jsonPath("$[6].to").value("VALIDEE"));
    mvc.perform(get("/api/v1/interventions/{id}/parts", id).with(manager))
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].productId").value(77));
    mvc.perform(get("/api/v1/interventions/{id}", id).with(as("user-1", "UTILISATEUR", pole)))
        .andExpect(header().string("ETag", etag(6)))
        .andExpect(jsonPath("$.cost").isEmpty());

    assertThat(count("maintenance.audit_entries WHERE entity_type='Intervention'", id))
        .isEqualTo(7);
    assertThat(count("maintenance.outbox_events WHERE event_type LIKE 'Intervention.%'", id))
        .isEqualTo(7);
    assertThat(count("maintenance.outbox_events WHERE event_type='PieceUsed.v1'", id)).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "SELECT payload->>'productId' FROM maintenance.outbox_events"
                    + " WHERE event_type='PieceUsed.v1' AND aggregate_id=?",
                String.class,
                id))
        .isEqualTo("77");
    for (String table : List.of("audit_entries", "intervention_statuts", "intervention_pieces")) {
      String column = table.equals("audit_entries") ? "entity_id" : "intervention_id";
      assertThatThrownBy(
              () -> jdbc.update("DELETE FROM maintenance." + table + " WHERE " + column + "=?", id))
          .isInstanceOf(DataAccessException.class);
    }
    assertThatThrownBy(
            () -> jdbc.queryForObject("SELECT count(*) FROM equipment.private_probe", Long.class))
        .isInstanceOf(DataAccessException.class);
  }

  @Test
  void aManagerWhoResolvedTheWorkCannotApproveIt() throws Exception {
    long id = declare(equipment(pole), as("user-2", "UTILISATEUR", pole)).get("id").asLong();
    RequestPostProcessor resolver = as("manager-1", "RESPONSABLE_POLE", pole);
    command(id, "assignment", 0, resolver, Map.of("technician", "tech-2"))
        .andExpect(status().isOk());
    command(id, "start", 1, resolver, null).andExpect(status().isOk());
    command(id, "resolution", 2, resolver, Map.of("actionTaken", "Fait par le responsable"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.resolvedBy").value("manager-1"));

    command(id, "validation", 3, resolver, null).andExpect(status().isForbidden());
    assertThat(
            jdbc.queryForObject(
                "SELECT statut FROM maintenance.interventions WHERE id = ?", String.class, id))
        .isEqualTo("RESOLUE");

    command(id, "validation", 3, as("manager-2", "RESPONSABLE_POLE", pole), null)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.validatedBy").value("manager-2"))
        .andExpect(jsonPath("$.resolvedBy").value("manager-1"));
    assertThat(
            jdbc.queryForObject(
                "SELECT resolu_par FROM maintenance.interventions WHERE id = ?", String.class, id))
        .isEqualTo("manager-1");
  }

  @Test
  void declarationIsIdempotentPerCallerAndKey() throws Exception {
    long equipmentId = equipment(pole);
    UUID key = UUID.randomUUID();
    String request =
        body(Map.of("equipmentId", equipmentId, "type", "CORRECTIVE", "description", "Fuite"));
    RequestPostProcessor user = as("user-2", "TECHNICIEN", pole);
    long first =
        read(declareWith(key, request, user).andExpect(status().isCreated())).get("id").asLong();
    long replay =
        read(declareWith(key, request, user).andExpect(status().isCreated())).get("id").asLong();
    assertThat(replay).isEqualTo(first);
    String different =
        body(Map.of("equipmentId", equipmentId, "type", "CORRECTIVE", "description", "Autre"));
    declareWith(key, different, user)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("CONFLICT"));
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM maintenance.interventions WHERE equipement_id=?",
                Long.class,
                equipmentId))
        .isEqualTo(1);
  }

  @Test
  void staleVersionsSkippedStepsAndCancellation() throws Exception {
    long id = declare(equipment(pole), as("user-3", "UTILISATEUR", pole)).get("id").asLong();
    RequestPostProcessor manager = as("manager-3", "RESPONSABLE_POLE", pole);
    command(id, "assignment", 7, manager, Map.of("technician", "t"))
        .andExpect(status().isConflict());
    command(id, "start", 0, manager, null)
        .andExpect(status().isUnprocessableEntity())
        .andExpect(jsonPath("$.code").value("INVALID_TRANSITION"));
    mvc.perform(
            post("/api/v1/interventions/{id}/start", id).with(manager).header("If-Match", "W/1"))
        .andExpect(status().isBadRequest());
    mvc.perform(post("/api/v1/interventions/{id}/start", id).with(manager))
        .andExpect(status().isBadRequest());
    command(id, "cancellation", 0, as("user-3", "UTILISATEUR", pole), Map.of("comment", " "))
        .andExpect(status().isBadRequest());
    command(id, "cancellation", 0, as("other-user", "UTILISATEUR", pole), Map.of("comment", "x"))
        .andExpect(status().isForbidden());
    command(id, "cancellation", 0, as("user-3", "UTILISATEUR", pole), Map.of("comment", "Doublon"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ANNULEE"));
    command(id, "assignment", 1, manager, Map.of("technician", "t"))
        .andExpect(status().isUnprocessableEntity());
    command(id, "rejection", 1, manager, Map.of("comment", "x"))
        .andExpect(status().isUnprocessableEntity());
  }

  @Test
  void deniesAnonymousWrongRoleWrongPoleAndUnassignedWork() throws Exception {
    long equipmentId = equipment(pole);
    long id = declare(equipmentId, as("user-4", "UTILISATEUR", pole)).get("id").asLong();
    mvc.perform(get("/api/v1/interventions")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/interventions").with(as("u", "UTILISATEUR")))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/interventions").param("pole", pole).with(as("u", "TECHNICIEN", "AUTRE")))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/interventions/{id}", id).with(as("u", "RESPONSABLE_POLE", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/interventions/{id}", 999_999_999L).with(as("d", "DIRECTEUR")))
        .andExpect(status().isNotFound());
    declareWith(
            UUID.randomUUID(),
            body(Map.of("equipmentId", equipmentId, "type", "CORRECTIVE", "description", "x")),
            as("u", "TECHNICIEN", "AUTRE"))
        .andExpect(status().isForbidden());
    command(id, "assignment", 0, as("t", "TECHNICIEN", pole), Map.of("technician", "t"))
        .andExpect(status().isForbidden());
    command(id, "assignment", 0, as("m", "RESPONSABLE_POLE", "AUTRE"), Map.of("technician", "t"))
        .andExpect(status().isNotFound());
    command(id, "assignment", 0, as("dir", "DIRECTEUR"), Map.of("technician", "tech-4"))
        .andExpect(status().isOk());
    command(id, "start", 1, as("someone-else", "TECHNICIEN", pole), null)
        .andExpect(status().isForbidden());
    command(id, "start", 1, as("tech-4", "TECHNICIEN", pole), null).andExpect(status().isOk());
    // QUALITE reads everything but never manages workflow.
    mvc.perform(get("/api/v1/interventions/{id}", id).with(as("q", "QUALITE")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.cost").isEmpty());
    command(id, "resolution", 2, as("q", "QUALITE"), Map.of("actionTaken", "x"))
        .andExpect(status().isForbidden());
  }

  @Test
  void rejectsUnknownArchivedAndUnavailableEquipmentAndInvalidPayloads() throws Exception {
    RequestPostProcessor director = as("dir", "DIRECTEUR");
    declareWith(
            UUID.randomUUID(),
            body(Map.of("equipmentId", 424242, "type", "CORRECTIVE", "description", "x")),
            director)
        .andExpect(status().isBadRequest());
    declareWith(
            UUID.randomUUID(),
            body(
                Map.of(
                    "equipmentId",
                    equipment(pole, true),
                    "type",
                    "CORRECTIVE",
                    "description",
                    "x")),
            director)
        .andExpect(status().isConflict());
    declareWith(
            UUID.randomUUID(),
            body(Map.of("equipmentId", equipment(pole), "type", "CORRECTIVE", "description", "")),
            director)
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.fieldErrors.description").exists());
    declareWith(
            UUID.randomUUID(),
            body(
                Map.of(
                    "equipmentId",
                    equipment(pole),
                    "type",
                    "CORRECTIVE",
                    "description",
                    "x",
                    "failureAt",
                    Instant.now().plusSeconds(86_400).toString())),
            director)
        .andExpect(status().isBadRequest());
    declareWith(
            UUID.randomUUID(),
            body(Map.of("equipmentId", equipment(pole), "type", "PREVENTIVE", "description", "x")),
            director)
        .andExpect(status().isBadRequest());
    declareWith(UUID.randomUUID(), "{not json", director).andExpect(status().isBadRequest());

    long id = declare(equipment(pole), director).get("id").asLong();
    command(id, "assignment", 0, director, Map.of("technician", "dir-tech", "providerId", 987654))
        .andExpect(status().isBadRequest());
    command(id, "assignment", 0, director, Map.of("technician", "dir-tech"))
        .andExpect(status().isOk());
    command(id, "start", 1, director, null).andExpect(status().isOk());
    command(id, "resolution", 2, director, Map.of("actionTaken", "x", "cost", "-5"))
        .andExpect(status().isBadRequest());
    command(
            id,
            "resolution",
            2,
            director,
            Map.of("actionTaken", "x", "parts", List.of(Map.of("productId", 1, "quantity", 0))))
        .andExpect(status().isBadRequest());

    when(directory.find(anyLong()))
        .thenThrow(new MaintenanceException(MaintenanceException.Kind.UNAVAILABLE, "down"));
    declareWith(
            UUID.randomUUID(),
            body(Map.of("equipmentId", 5, "type", "CORRECTIVE", "description", "x")),
            director)
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("UNAVAILABLE"));
  }

  @Test
  void searchFiltersBeforePaginationAndHonoursScope() throws Exception {
    long first = equipment(pole);
    long second = equipment(pole);
    RequestPostProcessor manager = as("manager-6", "RESPONSABLE_POLE", pole);
    declare(first, manager);
    declare(first, manager);
    long assigned = declare(second, manager).get("id").asLong();
    command(assigned, "assignment", 0, manager, Map.of("technician", "tech-6"))
        .andExpect(status().isOk());
    declare(equipment("ELSEWHERE"), as("dir", "DIRECTEUR"));

    mvc.perform(get("/api/v1/interventions").param("pole", pole).with(manager))
        .andExpect(jsonPath("$.total").value(3));
    mvc.perform(
            get("/api/v1/interventions")
                .param("equipmentId", Long.toString(first))
                .param("size", "1")
                .param("page", "2")
                .with(manager))
        .andExpect(jsonPath("$.total").value(2))
        .andExpect(jsonPath("$.page").value(2))
        .andExpect(jsonPath("$.items.length()").value(1));
    mvc.perform(
            get("/api/v1/interventions")
                .param("status", "PRISE_EN_CHARGE")
                .param("pole", pole)
                .with(manager))
        .andExpect(jsonPath("$.total").value(1));
    mvc.perform(
            get("/api/v1/interventions")
                .param("mine", "true")
                .with(as("tech-6", "TECHNICIEN", pole)))
        .andExpect(jsonPath("$.total").value(1))
        .andExpect(jsonPath("$.items[0].id").value(assigned));
    mvc.perform(get("/api/v1/interventions").param("page", "999").param("pole", pole).with(manager))
        .andExpect(jsonPath("$.page").value(1));
    mvc.perform(get("/api/v1/interventions").param("size", "101").with(manager))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/interventions").param("status", "INCONNU").with(manager))
        .andExpect(status().isBadRequest());
  }

  private ResultActions command(
      long id, String action, long version, RequestPostProcessor who, Object payload)
      throws Exception {
    var request =
        post("/api/v1/interventions/{id}/" + action, id)
            .with(who)
            .header("If-Match", etag(version));
    if (payload != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(body(payload));
    }
    return mvc.perform(request);
  }

  private ResultActions declareWith(UUID key, String content, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post("/api/v1/interventions")
            .with(who)
            .header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(content));
  }

  private JsonNode read(ResultActions result) throws Exception {
    return read(result.andReturn().getResponse().getContentAsString());
  }

  private long count(String fromWhere, long id) {
    String column = fromWhere.contains("audit_entries") ? "entity_id" : "aggregate_id";
    return jdbc.queryForObject(
        "SELECT count(*) FROM " + fromWhere + " AND " + column + "=?", Long.class, id);
  }
}
