package com.labsphere.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.notification.application.AlertIntake;
import com.labsphere.notification.application.MailSender;
import com.labsphere.notification.application.WeeklyDigestService;
import com.labsphere.notification.domain.DomainEvent;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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

/** SCRUM-94 weekly e-mail digest and SCRUM-143 notification audit. */
@SpringBootTest
@AutoConfigureMockMvc
class NotificationDigestAuditTest extends PostgresFixture {
  private static final AtomicInteger PEOPLE = new AtomicInteger();
  private static final String AUDIT = "/api/v1/audit/notification";
  private static final String DIGEST = "/api/v1/notification-preferences/digest";

  @Autowired private MockMvc mvc;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private ObjectMapper json;
  @Autowired private AlertIntake intake;
  @Autowired private WeeklyDigestService digests;
  @MockitoBean private MailSender mail;
  @MockitoBean private JwtDecoder decoder;
  private String subject;
  private String email;
  private RequestPostProcessor person;

  @DynamicPropertySource
  static void mail(DynamicPropertyRegistry properties) {
    properties.add("labsphere.notification.mail.enabled", () -> "true");
    properties.add("labsphere.notification.delivery-delay-ms", () -> "3600000");
  }

  @BeforeEach
  void freshPerson() {
    subject = "digest-" + PEOPLE.incrementAndGet() + "-" + UUID.randomUUID();
    email = subject + "@lab.example";
    person = withEmail(subject, "TECHNICIEN", email, "D" + PEOPLE.get());
    reset(mail);
  }

  @Test
  void theWeeklyDigestPreferenceNeedsTheEmailPreferenceFirst() throws Exception {
    // Without a stored subscription the digest is on by default but cannot be changed yet.
    mvc.perform(get(DIGEST).with(person))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.weeklyDigest").value(true));
    digest(false, person).andExpect(status().isBadRequest());

    subscribe();
    digest(false, person)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.weeklyDigest").value(false));
    mvc.perform(get(DIGEST).with(person)).andExpect(jsonPath("$.weeklyDigest").value(false));
    digest(true, person).andExpect(jsonPath("$.weeklyDigest").value(true));
    mvc.perform(put(DIGEST).with(person).contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isBadRequest());
    mvc.perform(get(DIGEST)).andExpect(status().isUnauthorized());
  }

  @Test
  void oneDigestPerPersonAndWeekIsQueuedAndSentOnce() throws Exception {
    subscribe();
    digests.enqueueWeek();
    digests.enqueueWeek(); // same week: no second digest
    assertThat(rows()).isEqualTo(1);
    assertThat(field("body")).startsWith("LabSphere — résumé des échéances de la semaine du ");

    deliverAll();
    assertThat(field("status")).isEqualTo("SENT");
    assertThat(field("attempts")).isEqualTo("1");
    verify(mail).send(eq(email), eq("LabSphere — résumé hebdomadaire"), anyString());
    deliverAll(); // already sent: never again
    verify(mail).send(eq(email), anyString(), anyString());
  }

  @Test
  void aFailingServerIsRetriedThenTheDigestIsMarkedFailed() throws Exception {
    subscribe();
    doThrow(new MailSender.MailFailure("SMTP_SEND"))
        .when(mail)
        .send(eq(email), anyString(), anyString());
    digests.enqueueWeek();
    deliverAll();
    assertThat(field("status")).isEqualTo("PENDING");
    assertThat(field("attempts")).isEqualTo("1");
    for (int attempt = 0; attempt < 10 && "PENDING".equals(field("status")); attempt++) {
      makeDue();
      deliverAll();
    }
    assertThat(field("status")).isEqualTo("FAILED");
  }

  @Test
  void anUnsubscribedPersonReceivesNoDigest() throws Exception {
    subscribe();
    digests.enqueueWeek();
    digest(false, person).andExpect(status().isOk());
    deliverAll();
    assertThat(field("status")).isEqualTo("CANCELLED");
    verify(mail, never()).send(eq(email), anyString(), anyString());
  }

  @Test
  void onlyDirectionAndQualityReadTheAuditWithFilters() throws Exception {
    long alert =
        intake
            .receive(
                new DomainEvent(
                    UUID.randomUUID(),
                    "MaintenancePlan.OVERDUE.v1",
                    Map.of(
                        "planId",
                        900000L + PEOPLE.get(),
                        "code",
                        "MAINT-AUDIT",
                        "equipmentId",
                        12,
                        "pole",
                        "AUD",
                        "nextDate",
                        "2026-11-01")))
            .alertId();
    mvc.perform(
            org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(
                    "/api/v1/alerts/{id}/acknowledgement", alert)
                .header("If-Match", "\"0\"")
                .with(as("auditor-manager", "RESPONSABLE_POLE", "AUD")))
        .andExpect(status().isOk());

    JsonNode page = read("?entityId=" + alert, as("dir", "DIRECTEUR"));
    assertThat(page.get("total").asLong()).isPositive();
    assertThat(page.get("snapshot").asLong()).isPositive();
    JsonNode newest = page.get("items").get(0);
    assertThat(newest.get("service").asString()).isEqualTo("notification");
    assertThat(newest.get("entityId").asLong()).isEqualTo(alert);
    assertThat(
            read("?entityId=" + alert + "&actor=auditor-manager", as("q", "QUALITE"))
                .get("total")
                .asLong())
        .isEqualTo(1);
    assertThat(
            read("?entityId=" + alert + "&actor=nobody", as("q", "QUALITE")).get("total").asLong())
        .isZero();
    String future = Instant.now().plus(1, ChronoUnit.HOURS).toString();
    assertThat(
            read("?entityId=" + alert + "&from=" + future, as("q", "QUALITE"))
                .get("total")
                .asLong())
        .isZero();

    mvc.perform(get(AUDIT).with(as("t", "TECHNICIEN", "AUD"))).andExpect(status().isForbidden());
    mvc.perform(get(AUDIT)).andExpect(status().isUnauthorized());
    for (String bad : List.of("?page=0", "?size=101", "?snapshot=-1")) {
      mvc.perform(get(AUDIT + bad).with(as("dir", "DIRECTEUR"))).andExpect(status().isBadRequest());
    }
  }

  private void subscribe() throws Exception {
    mvc.perform(
            put("/api/v1/notification-preferences")
                .with(person)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":true}"))
        .andExpect(status().isOk());
  }

  private ResultActions digest(boolean weekly, RequestPostProcessor who) throws Exception {
    return mvc.perform(
        put(DIGEST)
            .with(who)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"weeklyDigest\":" + weekly + "}"));
  }

  /** Other tests share the database: deliver every due digest, then look at ours. */
  private void deliverAll() {
    for (int guard = 0; guard < 500 && digests.deliverNext(); guard++) {
      // drain the due queue
    }
  }

  private void makeDue() {
    jdbc.update(
        "UPDATE notification.weekly_digest SET retry_at = now() - interval '1 second'"
            + " WHERE subject=? AND status='PENDING'",
        subject);
  }

  private long rows() {
    Long value =
        jdbc.queryForObject(
            "SELECT count(*) FROM notification.weekly_digest WHERE subject=?", Long.class, subject);
    return value == null ? 0 : value;
  }

  private String field(String column) {
    return jdbc.queryForObject(
        "SELECT " + column + "::text FROM notification.weekly_digest WHERE subject=?",
        String.class,
        subject);
  }

  private JsonNode read(String query, RequestPostProcessor who) throws Exception {
    return json.readTree(
        mvc.perform(get(AUDIT + query).with(who))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  private static RequestPostProcessor as(String subject, String role, String... poles) {
    return jwt()
        .jwt(token -> token.subject(subject).claim("pole_codes", List.of(poles)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }

  private static RequestPostProcessor withEmail(
      String subject, String role, String email, String pole) {
    return jwt()
        .jwt(
            token ->
                token
                    .subject(subject)
                    .claim("pole_codes", List.of(pole))
                    .claim("email", email)
                    .claim("email_verified", true))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }
}
