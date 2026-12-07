package com.labsphere.notification.application;

import com.labsphere.notification.domain.RetryPolicy;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class WeeklyDigestService {
  private record Subscription(String subject, String email, boolean global, String poles) {}

  private record Delivery(long id, String subject, String recipient, String body, int attempts) {}

  private static final ZoneId ZONE = ZoneId.of("Africa/Casablanca");
  private final JdbcTemplate jdbc;
  private final MailSender sender;
  private final Clock clock;
  private final boolean enabled;

  public WeeklyDigestService(
      JdbcTemplate jdbc,
      MailSender sender,
      Clock clock,
      @Value("${labsphere.notification.mail.enabled:false}") boolean enabled) {
    this.jdbc = jdbc;
    this.sender = sender;
    this.clock = clock;
    this.enabled = enabled;
  }

  @Transactional
  public int enqueueWeek() {
    if (!enabled) return 0;
    LocalDate week =
        LocalDate.now(clock.withZone(ZONE))
            .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    var subscribers =
        jdbc.query(
            "SELECT sujet,email,global_scope,poles FROM notification.abonnements WHERE actif AND weekly_digest",
            (rs, n) ->
                new Subscription(
                    rs.getString(1), rs.getString(2), rs.getBoolean(3), rs.getString(4)));
    int queued = 0;
    for (var subscriber : subscribers) {
      if (Boolean.TRUE.equals(
          jdbc.queryForObject(
              "SELECT EXISTS(SELECT 1 FROM notification.weekly_digest WHERE subject=? AND week_start=?)",
              Boolean.class,
              subscriber.subject(),
              week))) continue;
      String scope = " AND (? OR pole_code IS NULL OR pole_code=ANY(string_to_array(?,',')))";
      Timestamp from = Timestamp.from(week.minusDays(7).atStartOfDay(ZONE).toInstant()),
          to = Timestamp.from(week.atStartOfDay(ZONE).toInstant());
      Object[] parameters = {from, to, subscriber.global(), subscriber.poles()};
      Long total =
          jdbc.queryForObject(
              "SELECT count(*) FROM notification.alertes WHERE creee_le>=? AND creee_le<?" + scope,
              Long.class,
              parameters);
      List<String> lines =
          jdbc.query(
              "SELECT message FROM notification.alertes WHERE creee_le>=? AND creee_le<?"
                  + scope
                  + " ORDER BY creee_le,id LIMIT 500",
              (rs, n) -> rs.getString(1),
              parameters);
      String body =
          "LabSphere — résumé des échéances de la semaine du "
              + week.minusDays(7)
              + "\n"
              + total
              + " alertes.\n\n"
              + String.join("\n", lines)
              + (total != null && total > lines.size()
                  ? "\nRésumé limité à500 lignes; consulter toutes les alertes dans la plateforme."
                  : "");
      queued +=
          jdbc.update(
              "INSERT INTO notification.weekly_digest(subject,week_start,recipient,body) VALUES(?,?,?,?) ON CONFLICT(subject,week_start) DO NOTHING",
              subscriber.subject(),
              week,
              subscriber.email(),
              body);
    }
    return queued;
  }

  @Transactional
  public boolean deliverNext() {
    if (!enabled) return false;
    var rows =
        jdbc.query(
            "SELECT id,subject,recipient,body,attempts FROM notification.weekly_digest WHERE status='PENDING' AND retry_at<=? ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
            (rs, n) ->
                new Delivery(
                    rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getInt(5)),
            Timestamp.from(clock.instant()));
    if (rows.isEmpty()) return false;
    Delivery delivery = rows.getFirst();
    Boolean active =
        jdbc.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM notification.abonnements WHERE sujet=? AND actif AND weekly_digest AND email=?)",
            Boolean.class,
            delivery.subject(),
            delivery.recipient());
    if (!Boolean.TRUE.equals(active)) {
      jdbc.update(
          "UPDATE notification.weekly_digest SET status='CANCELLED' WHERE id=?", delivery.id());
      return true;
    }
    try {
      sender.send(delivery.recipient(), "LabSphere — résumé hebdomadaire", delivery.body());
      jdbc.update(
          "UPDATE notification.weekly_digest SET status='SENT',sent_at=?,attempts=attempts+1 WHERE id=?",
          Timestamp.from(clock.instant()),
          delivery.id());
    } catch (MailSender.MailFailure error) {
      int attempts = delivery.attempts() + 1;
      var next = RetryPolicy.nextAttempt(attempts, clock.instant());
      jdbc.update(
          "UPDATE notification.weekly_digest SET attempts=?,status=?,retry_at=? WHERE id=?",
          attempts,
          next.isPresent() ? "PENDING" : "FAILED",
          Timestamp.from(next.orElse(clock.instant())),
          delivery.id());
    }
    return true;
  }

  @Transactional(readOnly = true)
  public boolean preference(NotificationActor actor) {
    actor.requireRead();
    return jdbc
        .query(
            "SELECT weekly_digest FROM notification.abonnements WHERE sujet=?",
            (rs, n) -> rs.getBoolean(1),
            actor.subject())
        .stream()
        .findFirst()
        .orElse(true);
  }

  @Transactional
  public boolean preference(boolean enabled, NotificationActor actor) {
    actor.requireRead();
    int changed =
        jdbc.update(
            "UPDATE notification.abonnements SET weekly_digest=?,updated_at=now() WHERE sujet=?",
            enabled,
            actor.subject());
    if (changed == 0)
      throw com.labsphere.notification.domain.NotificationException.invalid(
          "Activez d’abord la préférence e-mail de votre compte vérifié.");
    return preference(actor);
  }
}
