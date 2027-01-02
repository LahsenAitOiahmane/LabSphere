package com.labsphere.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.notification.adapter.in.messaging.AlertEventListener;
import com.labsphere.notification.application.AlertIntake;
import com.labsphere.notification.application.AlertStore;
import com.labsphere.notification.application.DeliveryService;
import com.labsphere.notification.application.MailSender;
import com.labsphere.notification.domain.DomainEvent;
import com.rabbitmq.client.Channel;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class NotificationApiTest extends PostgresFixture {
  private static final AtomicInteger POLES = new AtomicInteger();
  @Autowired private MockMvc mvc;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private AlertIntake intake;
  @Autowired private DeliveryService deliveries;
  @Autowired private ObjectMapper json;
  @MockitoBean private MailSender mail;
  @MockitoBean private JwtDecoder decoder;
  private String pole;

  @DynamicPropertySource
  static void mail(DynamicPropertyRegistry properties) {
    properties.add("labsphere.notification.mail.enabled", () -> "true");
    // The scheduler never fires during tests; deliveries are driven explicitly.
    properties.add("labsphere.notification.delivery-delay-ms", () -> "3600000");
  }

  @BeforeEach
  void freshPole() {
    pole = "N" + POLES.incrementAndGet();
    reset(mail);
  }

  @Test
  void eventsBecomeScopedAlertsExactlyOnce() throws Exception {
    DomainEvent overdue = overdue(UUID.randomUUID(), 101);
    var first = intake.receive(overdue);
    assertThat(first.outcome()).isEqualTo(AlertStore.Outcome.ALERTE);
    assertThat(intake.receive(overdue)).isEqualTo(first);
    // Another event for the same plan and due date is a duplicate, not a second alert.
    var again = intake.receive(overdue(UUID.randomUUID(), 101));
    assertThat(again.outcome()).isEqualTo(AlertStore.Outcome.DOUBLON);
    assertThat(again.alertId()).isEqualTo(first.alertId());
    assertThat(
            intake
                .receive(
                    new DomainEvent(
                        UUID.randomUUID(), "DocumentAjoute.v1", Map.of("documentId", 1)))
                .outcome())
        .isEqualTo(AlertStore.Outcome.IGNORE);
    long shared =
        intake
            .receive(
                new DomainEvent(
                    UUID.randomUUID(),
                    "StockSousSeuil.v1",
                    Map.of(
                        "productId",
                        9,
                        "reference",
                        "LMP-" + pole,
                        "name",
                        "Lampe",
                        "level",
                        "CRITIQUE",
                        "currentStock",
                        0,
                        "minimumStock",
                        2)))
            .alertId();

    long id = first.alertId();
    mvc.perform(get("/api/v1/alerts/{id}", id).with(as("tech", "TECHNICIEN", pole)))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", "\"0\""))
        .andExpect(jsonPath("$.type").value("MAINTENANCE_DEPASSEE"))
        .andExpect(jsonPath("$.level").value("ROUGE"))
        .andExpect(jsonPath("$.status").value("OUVERTE"));
    RequestPostProcessor outsider = as("other", "TECHNICIEN", "ELSEWHERE");
    mvc.perform(get("/api/v1/alerts/{id}", id).with(outsider)).andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/alerts/{id}", shared).with(outsider)).andExpect(status().isOk());
    mvc.perform(get("/api/v1/alerts/{id}", id).with(as("dir", "DIRECTEUR")))
        .andExpect(status().isOk());
    assertThat(count("notification.alertes WHERE pole_code='" + pole + "'")).isEqualTo(1);
    assertThat(count("notification.evenements_recus WHERE alerte_id=" + id)).isEqualTo(2);
  }

  @Test
  void stockThresholdAndExpiryEventsReachTheAlertsList() throws Exception {
    AlertEventListener listener = new AlertEventListener(intake, json);
    String reference = "LMP-" + pole;
    long faible =
        deliver(
            listener,
            "StockSousSeuil.v1",
            Map.of(
                "productId",
                11,
                "reference",
                reference,
                "name",
                "Lampe deutérium",
                "level",
                "FAIBLE",
                "currentStock",
                1,
                "minimumStock",
                2));
    long critique =
        deliver(
            listener,
            "StockSousSeuil.v1",
            Map.of(
                "productId",
                12,
                "reference",
                reference,
                "name",
                "Gants nitrile",
                "level",
                "CRITIQUE",
                "currentStock",
                0,
                "minimumStock",
                2));
    long soon =
        deliver(
            listener,
            "LotPeremption.SOON.v1",
            Map.of(
                "lotId",
                21,
                "productId",
                11,
                "lotNumber",
                "L-SOON-" + pole,
                "expiresOn",
                "2026-12-20"));
    long expired =
        deliver(
            listener,
            "LotPeremption.EXPIRED.v1",
            Map.of(
                "lotId",
                22,
                "productId",
                11,
                "lotNumber",
                "L-DEAD-" + pole,
                "expiresOn",
                "2026-12-01"));

    // Stock alerts are laboratory-wide: any role, in any pole, sees them in the alerts list.
    JsonNode listed =
        json.readTree(
            mvc.perform(
                    get("/api/v1/alerts")
                        .param("size", "100")
                        .with(as("outsider", "UTILISATEUR", "ELSEWHERE")))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString());
    Map<Long, JsonNode> byId = new HashMap<>();
    listed.get("items").forEach(item -> byId.put(item.get("id").asLong(), item));
    assertThat(byId).containsKeys(faible, critique, soon, expired);
    assertThat(byId.get(faible).get("type").asString()).isEqualTo("STOCK_FAIBLE");
    assertThat(byId.get(faible).get("level").asString()).isEqualTo("ORANGE");
    assertThat(byId.get(faible).get("pole").isNull()).isTrue();
    assertThat(byId.get(critique).get("type").asString()).isEqualTo("STOCK_CRITIQUE");
    assertThat(byId.get(critique).get("level").asString()).isEqualTo("ROUGE");
    assertThat(byId.get(soon).get("type").asString()).isEqualTo("PEREMPTION_PROCHE");
    assertThat(byId.get(soon).get("level").asString()).isEqualTo("ORANGE");
    assertThat(byId.get(expired).get("type").asString()).isEqualTo("PEREMPTION_DEPASSEE");
    assertThat(byId.get(expired).get("level").asString()).isEqualTo("ROUGE");
    assertThat(byId.get(expired).get("message").asString())
        .contains("L-DEAD-" + pole)
        .contains("2026-12-01");

    // A laboratory-wide alert can be acknowledged by any pole manager.
    acknowledge(critique, 0, as("manager", "RESPONSABLE_POLE", "ELSEWHERE"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("ACQUITTEE"));
  }

  @Test
  void onlyPoleManagersQualityOrTheDirectorAcknowledge() throws Exception {
    long id = intake.receive(overdue(UUID.randomUUID(), 202)).alertId();
    acknowledge(id, 0, as("tech", "TECHNICIEN", pole)).andExpect(status().isForbidden());
    acknowledge(id, 0, as("m2", "RESPONSABLE_POLE", "ELSEWHERE")).andExpect(status().isNotFound());
    acknowledge(id, 4, as("m1", "RESPONSABLE_POLE", pole)).andExpect(status().isConflict());
    acknowledge(id, 0, as("m1", "RESPONSABLE_POLE", pole))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", "\"1\""))
        .andExpect(jsonPath("$.status").value("ACQUITTEE"))
        .andExpect(jsonPath("$.acknowledgedBy").value("m1"));
    acknowledge(id, 1, as("dir", "DIRECTEUR")).andExpect(status().isConflict());
    mvc.perform(
            get("/api/v1/alerts")
                .param("status", "OUVERTE")
                .with(as("m1", "RESPONSABLE_POLE", pole)))
        .andExpect(status().isOk());
    assertThat(count("notification.audit_entries WHERE entity_id=" + id)).isEqualTo(2);
  }

  @Test
  void emailNeedsAVerifiedAddressAndAnOperationalRole() throws Exception {
    preferences(true, withEmail("t1", "TECHNICIEN", "t1@lab.example", false, pole))
        .andExpect(status().isBadRequest());
    preferences(true, withEmail("u1", "UTILISATEUR", "u1@lab.example", true, pole))
        .andExpect(status().isForbidden());
    RequestPostProcessor technician = withEmail("t1", "TECHNICIEN", "t1@lab.example", true, pole);
    preferences(true, technician)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.email").value(true))
        .andExpect(jsonPath("$.address").value("t1@lab.example"));
    mvc.perform(get("/api/v1/notification-preferences").with(technician))
        .andExpect(jsonPath("$.email").value(true));
    preferences(false, technician).andExpect(jsonPath("$.email").value(false));
    mvc.perform(
            put("/api/v1/notification-preferences")
                .with(technician)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":true,\"address\":\"attacker@evil.example\"}"))
        .andExpect(jsonPath("$.address").value("t1@lab.example"));
  }

  @Test
  void emailsAreSentOnceRetriedOnFailureAndThenMarkedFailed() throws Exception {
    String subject = "mail-" + pole;
    preferences(true, withEmail(subject, "RESPONSABLE_POLE", subject + "@lab.example", true, pole))
        .andExpect(status().isOk());
    // Failing server: every attempt fails until the delivery is given up.
    doThrow(new MailSender.MailFailure("SMTP_SEND"))
        .when(mail)
        .send(anyString(), anyString(), anyString());
    long failing = intake.receive(overdue(UUID.randomUUID(), 303)).alertId();
    for (int attempt = 1; attempt <= 5; attempt++) {
      makeDue();
      deliveries.deliverDue();
    }
    assertThat(
            jdbc.queryForObject(
                "SELECT statut || ':' || tentatives || ':' || derniere_erreur"
                    + " FROM notification.envois WHERE alerte_id=?",
                String.class,
                failing))
        .isEqualTo("ECHEC:5:SMTP_SEND");

    // Working server: sent once, never again.
    reset(mail);
    doNothing().when(mail).send(anyString(), anyString(), anyString());
    long working = intake.receive(overdue(UUID.randomUUID(), 304)).alertId();
    makeDue();
    deliveries.deliverDue();
    deliveries.deliverDue();
    verify(mail).send(eq(subject + "@lab.example"), startsWith("[LabSphere] ROUGE"), anyString());
    assertThat(
            jdbc.queryForObject(
                "SELECT statut FROM notification.envois WHERE alerte_id=?", String.class, working))
        .isEqualTo("ENVOYE");
  }

  @Test
  void eventsCannotBeSubmittedOverHttp() throws Exception {
    RequestPostProcessor director = as("dir", "DIRECTEUR");
    for (String path : List.of("/api/v1/notification-events", "/api/v1/alerts/events")) {
      mvc.perform(
              post(path)
                  .with(director)
                  .contentType(MediaType.APPLICATION_JSON)
                  .content("{\"eventId\":\"" + UUID.randomUUID() + "\"}"))
          .andExpect(status().is4xxClientError());
    }
    mvc.perform(
            post("/api/v1/alerts")
                .with(director)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().is4xxClientError());
    assertThat(count("notification.evenements_recus WHERE event_type='Forged.v1'")).isZero();
  }

  /** Sends one stock event through the real RabbitMQ listener and returns the created alert id. */
  private long deliver(AlertEventListener listener, String type, Map<String, Object> payload)
      throws Exception {
    UUID eventId = UUID.randomUUID();
    MessageProperties properties = new MessageProperties();
    properties.setReceivedExchange("labsphere.stock.events");
    properties.setReceivedRoutingKey(type);
    properties.setMessageId(eventId.toString());
    properties.setDeliveryTag(7);
    byte[] body =
        json.writeValueAsBytes(
            Map.of(
                "eventId",
                eventId,
                "schemaVersion",
                1,
                "producer",
                "stock",
                "type",
                type,
                "payload",
                payload));
    Channel channel = mock(Channel.class);
    listener.receive(new Message(body, properties), channel);
    verify(channel).basicAck(7, false);
    Long alertId =
        jdbc.queryForObject(
            "SELECT alerte_id FROM notification.evenements_recus WHERE event_id=?",
            Long.class,
            eventId);
    assertThat(alertId).isNotNull();
    return alertId;
  }

  private DomainEvent overdue(UUID eventId, long planId) {
    long plan = planId * 1000 + POLES.get();
    return new DomainEvent(
        eventId,
        "MaintenancePlan.OVERDUE.v1",
        Map.of(
            "planId",
            plan,
            "code",
            "MAINT-" + plan,
            "equipmentId",
            12,
            "pole",
            pole,
            "nextDate",
            "2026-11-01"));
  }

  private void makeDue() {
    jdbc.update(
        "UPDATE notification.envois SET prochaine_tentative = now() - interval '1 second'"
            + " WHERE statut = 'EN_ATTENTE'");
  }

  private ResultActions acknowledge(long id, long version, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post("/api/v1/alerts/{id}/acknowledgement", id)
            .header("If-Match", "\"" + version + "\"")
            .with(who));
  }

  private ResultActions preferences(boolean email, RequestPostProcessor who) throws Exception {
    return mvc.perform(
        put("/api/v1/notification-preferences")
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"email\":" + email + "}"));
  }

  private long count(String from) {
    Long value = jdbc.queryForObject("SELECT count(*) FROM " + from, Long.class);
    return value == null ? 0 : value;
  }

  private static RequestPostProcessor as(String subject, String role, String... poles) {
    return jwt()
        .jwt(token -> token.subject(subject).claim("pole_codes", List.of(poles)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private static RequestPostProcessor withEmail(
      String subject, String role, String email, boolean verified, String... poles) {
    return jwt()
        .jwt(
            token ->
                token
                    .subject(subject)
                    .claim("pole_codes", List.of(poles))
                    .claim("email", email)
                    .claim("email_verified", verified))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }
}
