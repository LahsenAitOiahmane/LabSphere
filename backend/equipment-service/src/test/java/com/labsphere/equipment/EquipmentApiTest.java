package com.labsphere.equipment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.application.EquipmentService;
import com.labsphere.equipment.application.EquipmentStore;
import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentException;
import com.labsphere.equipment.domain.EquipmentStatus;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class EquipmentApiTest extends PostgresFixture {
  private static final AtomicInteger IDS = new AtomicInteger();
  private static final EquipmentActor DIRECTOR =
      new EquipmentActor("director", Set.of("DIRECTEUR"), Set.of());
  @Autowired private MockMvc mvc;
  @Autowired private ObjectMapper json;
  @Autowired private EquipmentService service;
  @Autowired private EquipmentStore store;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private Flyway flyway;
  @Autowired private TransactionTemplate transactions;
  @MockitoBean private JwtDecoder decoder;
  private String pole;
  private String type;

  @BeforeEach
  void references() {
    int n = IDS.incrementAndGet();
    pole = "P" + n;
    type = "T" + n;
    service.addReference(EquipmentStore.Catalog.POLES, pole, "Pôle test", DIRECTOR);
    service.addReference(EquipmentStore.Catalog.TYPES, type, "Type test", DIRECTOR);
  }

  @Test
  void createReadReplaceArchiveAndTrace() throws Exception {
    JsonNode created = create("Spectromètre", "FONCTIONNEL", UUID.randomUUID());
    long id = created.get("id").asLong();
    assertThat(created.get("code").asText()).isEqualTo("CAC-" + pole + "-" + type + "-001");
    mvc.perform(get("/api/v1/equipments/{id}", id).with(role("DIRECTEUR")))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", "\"0\""));
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(role("RESPONSABLE_POLE", pole))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Appareil modifié", "HORS_SERVICE")))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", "\"1\""));
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(role("DIRECTEUR"))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Ancienne version", "REFORME")))
        .andExpect(status().isConflict());
    mvc.perform(
            delete("/api/v1/equipments/{id}", id)
                .with(role("DIRECTEUR"))
                .header("If-Match", "\"1\""))
        .andExpect(status().isUnprocessableEntity());
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(role("DIRECTEUR"))
                .header("If-Match", "\"1\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Appareil réformé", "REFORME")))
        .andExpect(status().isOk());
    mvc.perform(
            delete("/api/v1/equipments/{id}", id)
                .with(role("DIRECTEUR"))
                .header("If-Match", "\"2\""))
        .andExpect(status().isNoContent());
    mvc.perform(get("/api/v1/equipments").param("pole", pole).with(role("DIRECTEUR")))
        .andExpect(jsonPath("$.total").value(0));
    mvc.perform(
            get("/api/v1/equipments")
                .param("pole", pole)
                .param("archived", "true")
                .with(role("DIRECTEUR")))
        .andExpect(jsonPath("$.total").value(1))
        .andExpect(jsonPath("$.items[0].archived").value(true));
    mvc.perform(get("/api/v1/equipments/{id}", id).with(role("TECHNICIEN", pole)))
        .andExpect(status().isNotFound());
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM equipment.audit_entries WHERE entity_type='Equipment' AND entity_id=?",
                Long.class,
                id))
        .isEqualTo(4);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM equipment.outbox_events WHERE aggregate_id=?",
                Long.class,
                id))
        .isEqualTo(4);
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "DELETE FROM equipment.audit_entries WHERE entity_type='Equipment' AND entity_id=?",
                    id))
        .isInstanceOf(DataAccessException.class);
  }

  @Test
  void filtersBeforePaginationAndTreatsWildcardsLiterally() throws Exception {
    create("Microscope électronique", "FONCTIONNEL", UUID.randomUUID());
    create("Microscope de secours", "HORS_SERVICE", UUID.randomUUID());
    create("Microscope électronique 2", "FONCTIONNEL", UUID.randomUUID());
    mvc.perform(
            get("/api/v1/equipments")
                .with(role("UTILISATEUR", pole))
                .param("pole", pole)
                .param("type", type)
                .param("status", "FONCTIONNEL")
                .param("q", "electronique")
                .param("size", "1")
                .param("page", "2"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.total").value(2))
        .andExpect(jsonPath("$.page").value(2))
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].name").value("Microscope électronique 2"))
        .andExpect(jsonPath("$.items[0].purchasePrice").isEmpty());
    mvc.perform(
            get("/api/v1/equipments")
                .with(role("QUALITE"))
                .param("pole", pole)
                .param("page", "999"))
        .andExpect(jsonPath("$.page").value(1))
        .andExpect(jsonPath("$.total").value(3));
    for (String literal : List.of("%", "_", "' OR 1=1 --")) {
      mvc.perform(
              get("/api/v1/equipments")
                  .with(role("DIRECTEUR"))
                  .param("pole", pole)
                  .param("q", literal))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.total").value(0));
    }
  }

  @Test
  void deniesWrongRoleWrongPoleAndAnonymousRequests() throws Exception {
    long id = create("Appareil", "FONCTIONNEL", UUID.randomUUID()).get("id").asLong();
    mvc.perform(get("/api/v1/equipments")).andExpect(status().isUnauthorized());
    mvc.perform(
            post("/api/v1/equipments")
                .with(role("TECHNICIEN", pole))
                .header("Idempotency-Key", UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Interdit", "FONCTIONNEL")))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/equipments").with(role("UTILISATEUR")))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/equipments").with(role("UTILISATEUR", "AUTRE")).param("pole", pole))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/equipments/{id}", id).with(role("RESPONSABLE_POLE", "AUTRE")))
        .andExpect(status().isNotFound());
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(role("RESPONSABLE_POLE", "AUTRE"))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Interdit", "FONCTIONNEL")))
        .andExpect(status().isForbidden());
    mvc.perform(
            delete("/api/v1/equipments/{id}", id)
                .with(role("RESPONSABLE_POLE", pole))
                .header("If-Match", "\"0\""))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/equipments").with(role("TECHNICIEN", pole)).param("archived", "true"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/equipments/{id}", Long.MAX_VALUE).with(role("DIRECTEUR")))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/equipments").with(role("UNKNOWN", pole)))
        .andExpect(status().isForbidden());
  }

  @Test
  void validatesRequestsAndDoesNotExposeDatabaseErrors() throws Exception {
    mvc.perform(
            post("/api/v1/equipments")
                .with(role("DIRECTEUR"))
                .header("Idempotency-Key", UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
        .andExpect(jsonPath("$.fieldErrors.name").exists())
        .andExpect(jsonPath("$.traceId").exists());
    mvc.perform(
            post("/api/v1/equipments")
                .with(role("DIRECTEUR"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Appareil", "FONCTIONNEL")))
        .andExpect(status().isBadRequest());
    for (String query : List.of("page=0", "size=101", "status=ROUGE", "page=nope")) {
      mvc.perform(get("/api/v1/equipments?" + query).with(role("DIRECTEUR")))
          .andExpect(status().isBadRequest());
    }
    mvc.perform(
            post("/api/v1/equipments")
                .with(role("DIRECTEUR"))
                .header("Idempotency-Key", UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Appareil", "INCONNU")))
        .andExpect(status().isBadRequest());
    long id = create("Appareil", "FONCTIONNEL", UUID.randomUUID()).get("id").asLong();
    mvc.perform(
            delete("/api/v1/equipments/{id}", id).with(role("DIRECTEUR")).header("If-Match", "*"))
        .andExpect(status().isBadRequest());
    mvc.perform(
            put("/api/v1/equipments/{id}", id)
                .with(role("DIRECTEUR"))
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Appareil", "REFORME")))
        .andExpect(status().isUnprocessableEntity());
    mvc.perform(
            post("/api/v1/equipment-references/poles")
                .with(role("DIRECTEUR"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("code", pole, "name", "Doublon"))))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("DATA_CONFLICT"))
        .andExpect(
            content()
                .string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("INSERT"))));
  }

  @Test
  void createsAndScopesReferenceCatalogs() throws Exception {
    mvc.perform(get("/api/v1/equipment-references/poles").with(role("TECHNICIEN", pole)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].code").value(pole));
    mvc.perform(get("/api/v1/equipment-references/types").with(role("DIRECTEUR")))
        .andExpect(status().isOk());
    mvc.perform(get("/api/v1/equipment-references/unknown").with(role("DIRECTEUR")))
        .andExpect(status().isBadRequest());
    mvc.perform(
            post("/api/v1/equipment-references/types")
                .with(role("DIRECTEUR"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    json.writeValueAsString(Map.of("code", "NEW" + pole, "name", "Nouveau type"))))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.code").value("NEW" + pole));
    mvc.perform(
            post("/api/v1/equipment-references/poles")
                .with(role("RESPONSABLE_POLE", pole))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("code", "OTHER", "name", "Autre"))))
        .andExpect(status().isForbidden());
  }

  @Test
  void retriesAreIdempotentAndKeyReuseConflicts() throws Exception {
    UUID key = UUID.randomUUID();
    JsonNode first = create("Idempotent", "FONCTIONNEL", key);
    assertThat(create("Idempotent", "FONCTIONNEL", key)).isEqualTo(first);
    mvc.perform(
            post("/api/v1/equipments")
                .with(role("DIRECTEUR"))
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("Changed", "FONCTIONNEL")))
        .andExpect(status().isConflict());
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM equipment.outbox_events WHERE aggregate_id=?",
                Long.class,
                first.get("id").asLong()))
        .isEqualTo(1);
  }

  @Test
  void concurrentCreatesUseDistinctCodesAndConcurrentRetriesCreateOnce() throws Exception {
    var details = details("Concurrent");
    try (var executor = Executors.newFixedThreadPool(4)) {
      List<Callable<Equipment>> commands = new ArrayList<>();
      for (int i = 0; i < 12; i++)
        commands.add(() -> service.create(details, UUID.randomUUID(), DIRECTOR));
      var results = executor.invokeAll(commands);
      Set<String> codes = new java.util.HashSet<>();
      for (var result : results) codes.add(result.get().code());
      assertThat(codes).hasSize(12);
      UUID key = UUID.randomUUID();
      commands.clear();
      for (int i = 0; i < 4; i++) commands.add(() -> service.create(details, key, DIRECTOR));
      Set<Long> ids = new java.util.HashSet<>();
      for (var result : executor.invokeAll(commands)) ids.add(result.get().id());
      assertThat(ids).hasSize(1);
    }
  }

  @Test
  void staleDatabaseWritesRollbackAndSchemaIsIsolated() {
    Equipment original = service.create(details("Original"), UUID.randomUUID(), DIRECTOR);
    service.update(original.id(), details("New"), 0, DIRECTOR);
    assertThatThrownBy(
            () ->
                transactions.executeWithoutResult(
                    status -> store.update(original, details("Lost update"), "director")))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(
            () -> transactions.executeWithoutResult(status -> store.archive(original, "director")))
        .isInstanceOf(EquipmentException.class);
    assertThat(service.get(original.id(), DIRECTOR).details().name()).isEqualTo("New");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM equipment.outbox_events WHERE aggregate_id=?",
                Long.class,
                original.id()))
        .isEqualTo(2);
    assertThatThrownBy(() -> jdbc.queryForList("SELECT * FROM stock.private_probe"))
        .isInstanceOf(DataAccessException.class);
    assertThat(
            jdbc.queryForObject(
                "SELECT rolsuper FROM pg_roles WHERE rolname=current_user", Boolean.class))
        .isFalse();
    flyway.validate();
    assertThat(flyway.migrate().migrationsExecuted).isZero();
  }

  private JsonNode create(String name, String state, UUID key) throws Exception {
    String response =
        mvc.perform(
                post("/api/v1/equipments")
                    .with(role("DIRECTEUR"))
                    .header("Idempotency-Key", key)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(body(name, state)))
            .andExpect(status().isCreated())
            .andExpect(header().exists("Location"))
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response);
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

  private EquipmentDetails details(String name) {
    return new EquipmentDetails(
        name,
        pole,
        type,
        EquipmentStatus.FONCTIONNEL,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null);
  }

  private RequestPostProcessor role(String role, String... poles) {
    return jwt()
        .jwt(token -> token.subject("director").claim("pole_codes", List.of(poles)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }
}
