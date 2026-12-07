package com.labsphere.notification.adapter.out.persistence;

import com.labsphere.notification.application.AlertStore;
import com.labsphere.notification.application.NotificationPage;
import com.labsphere.notification.domain.Alert;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.AlertType;
import com.labsphere.notification.domain.NewAlert;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

/** All SQL is constant text with named parameters; filters only toggle fixed fragments. */
@Repository
public class JdbcAlertStore implements AlertStore {
  private static final String COLUMNS =
      """
      id, type, niveau, pole_code, entite_type, entite_id, message, statut, acquittee_par,
      acquittee_le, version, creee_le
      """;
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public JdbcAlertStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  @Override
  public void lockKey(String key) {
    jdbc.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))", Map.of("key", key), rs -> {});
  }

  @Override
  public Optional<Processed> processed(UUID eventId) {
    return jdbc
        .query(
            "SELECT resultat, alerte_id FROM notification.evenements_recus WHERE event_id=:id",
            Map.of("id", eventId),
            (rs, row) -> {
              long alert = rs.getLong("alerte_id");
              return new Processed(
                  Outcome.valueOf(rs.getString("resultat")), rs.wasNull() ? null : alert);
            })
        .stream()
        .findFirst();
  }

  @Override
  public void recordEvent(UUID eventId, String type, Outcome outcome, Long alertId) {
    jdbc.update(
        """
        INSERT INTO notification.evenements_recus(event_id, event_type, resultat, alerte_id)
        VALUES (:id, :type, :outcome, :alert)
        """,
        new MapSqlParameterSource("id", eventId)
            .addValue("type", type)
            .addValue("outcome", outcome.name())
            .addValue("alert", alertId, Types.BIGINT));
  }

  @Override
  public Optional<Long> insertAlert(NewAlert alert) {
    return jdbc
        .query(
            """
            INSERT INTO notification.alertes(type, niveau, pole_code, entite_type, entite_id,
              message, cle_dedoublonnage)
            VALUES (:type, :level, :pole, :entityType, :entityId, :message, :key)
            ON CONFLICT (cle_dedoublonnage) DO NOTHING
            RETURNING id
            """,
            new MapSqlParameterSource("type", alert.type().name())
                .addValue("level", alert.level().name())
                .addValue("pole", alert.pole(), Types.VARCHAR)
                .addValue("entityType", alert.entityType())
                .addValue("entityId", alert.entityId())
                .addValue("message", alert.message())
                .addValue("key", alert.deduplicationKey()),
            (rs, row) -> rs.getLong(1))
        .stream()
        .findFirst();
  }

  @Override
  public Optional<Long> alertIdByKey(String key) {
    return jdbc
        .query(
            "SELECT id FROM notification.alertes WHERE cle_dedoublonnage=:key",
            Map.of("key", key),
            (rs, row) -> rs.getLong(1))
        .stream()
        .findFirst();
  }

  @Override
  public int queueDeliveries(long alertId, String pole) {
    return jdbc.update(
        """
        INSERT INTO notification.envois(alerte_id, sujet, destinataire)
        SELECT :alert, sujet, email FROM notification.abonnements
        WHERE actif AND (global_scope OR CAST(:pole AS VARCHAR) IS NULL
          OR (',' || poles || ',') LIKE ('%,' || CAST(:pole AS VARCHAR) || ',%'))
        ON CONFLICT (alerte_id, sujet, canal) DO NOTHING
        """,
        new MapSqlParameterSource("alert", alertId).addValue("pole", pole, Types.VARCHAR));
  }

  @Override
  public Optional<Alert> find(long id) {
    return jdbc
        .query(
            "SELECT " + COLUMNS + " FROM notification.alertes WHERE id=:id",
            Map.of("id", id),
            JdbcAlertStore::alert)
        .stream()
        .findFirst();
  }

  @Override
  public Optional<Alert> lock(long id) {
    return jdbc
        .query(
            "SELECT " + COLUMNS + " FROM notification.alertes WHERE id=:id FOR UPDATE",
            Map.of("id", id),
            JdbcAlertStore::alert)
        .stream()
        .findFirst();
  }

  @Override
  public Alert acknowledge(long id, String actor) {
    return jdbc.queryForObject(
        "UPDATE notification.alertes SET statut='ACQUITTEE', acquittee_par=:actor,"
            + " acquittee_le=now(), version=version+1 WHERE id=:id RETURNING "
            + COLUMNS,
        new MapSqlParameterSource("id", id).addValue("actor", actor),
        JdbcAlertStore::alert);
  }

  @Override
  public NotificationPage<Alert> search(Search search) {
    String where =
        " WHERE (:global OR pole_code IS NULL OR pole_code IN (:poles))"
            + " AND (CAST(:status AS VARCHAR) IS NULL OR statut = :status)"
            + " AND (CAST(:level AS VARCHAR) IS NULL OR niveau = :level)";
    var params =
        new MapSqlParameterSource("global", search.global())
            // IN () is invalid SQL; a sentinel that no pole code can match keeps it constant.
            .addValue(
                "poles", search.poles().isEmpty() ? List.of("-") : List.copyOf(search.poles()))
            .addValue(
                "status", search.status() == null ? null : search.status().name(), Types.VARCHAR)
            .addValue("level", search.level() == null ? null : search.level().name(), Types.VARCHAR)
            .addValue("limit", search.size())
            .addValue("offset", (long) (search.page() - 1) * search.size());
    Long total =
        jdbc.queryForObject(
            "SELECT count(*) FROM notification.alertes" + where, params, Long.class);
    List<Alert> items =
        jdbc.query(
            "SELECT "
                + COLUMNS
                + " FROM notification.alertes"
                + where
                + " ORDER BY (statut = 'OUVERTE') DESC, (niveau = 'ROUGE') DESC, id DESC"
                + " LIMIT :limit OFFSET :offset",
            params,
            JdbcAlertStore::alert);
    return new NotificationPage<>(items, total == null ? 0 : total, search.page(), search.size());
  }

  @Override
  public Optional<Subscription> subscription(String subject) {
    return jdbc
        .query(
            "SELECT sujet, email, actif FROM notification.abonnements WHERE sujet=:subject",
            Map.of("subject", subject),
            (rs, row) ->
                new Subscription(
                    rs.getString("sujet"), rs.getString("email"), rs.getBoolean("actif")))
        .stream()
        .findFirst();
  }

  @Override
  public void saveSubscription(
      String subject, String email, boolean global, Set<String> poles, boolean active) {
    jdbc.update(
        """
        INSERT INTO notification.abonnements(sujet, email, global_scope, poles, actif)
        VALUES (:subject, :email, :global, :poles, :active)
        ON CONFLICT (sujet) DO UPDATE SET email=EXCLUDED.email, global_scope=EXCLUDED.global_scope,
          poles=EXCLUDED.poles, actif=EXCLUDED.actif, updated_at=now()
        """,
        new MapSqlParameterSource("subject", subject)
            .addValue("email", email)
            .addValue("global", global)
            .addValue("poles", String.join(",", new TreeSet<>(poles)))
            .addValue("active", active));
  }

  @Override
  public List<Delivery> claimDue(Instant now, int limit) {
    return jdbc.query(
        """
        SELECT e.id, e.destinataire, e.tentatives, a.type, a.niveau, a.message
        FROM notification.envois e JOIN notification.alertes a ON a.id = e.alerte_id
        WHERE e.statut = 'EN_ATTENTE' AND e.prochaine_tentative <= :now
        ORDER BY e.prochaine_tentative, e.id
        LIMIT :limit
        FOR UPDATE OF e SKIP LOCKED
        """,
        new MapSqlParameterSource("now", Timestamp.from(now)).addValue("limit", limit),
        (rs, row) ->
            new Delivery(
                rs.getLong("id"),
                rs.getString("destinataire"),
                rs.getInt("tentatives"),
                AlertType.valueOf(rs.getString("type")),
                AlertLevel.valueOf(rs.getString("niveau")),
                rs.getString("message")));
  }

  @Override
  public void markSent(long deliveryId, Instant at) {
    jdbc.update(
        """
        UPDATE notification.envois SET statut='ENVOYE', envoye_le=:at, tentatives=tentatives+1,
          derniere_erreur=NULL WHERE id=:id
        """,
        new MapSqlParameterSource("id", deliveryId).addValue("at", Timestamp.from(at)));
  }

  @Override
  public void markRetry(long deliveryId, int attempts, Instant next, String error) {
    jdbc.update(
        """
        UPDATE notification.envois SET tentatives=:attempts, prochaine_tentative=:next,
          derniere_erreur=:error WHERE id=:id
        """,
        new MapSqlParameterSource("id", deliveryId)
            .addValue("attempts", attempts)
            .addValue("next", Timestamp.from(next))
            .addValue("error", error));
  }

  @Override
  public void markFailed(long deliveryId, int attempts, String error) {
    jdbc.update(
        """
        UPDATE notification.envois SET statut='ECHEC', tentatives=:attempts,
          derniere_erreur=:error WHERE id=:id
        """,
        new MapSqlParameterSource("id", deliveryId)
            .addValue("attempts", attempts)
            .addValue("error", error));
  }

  @Override
  public void audit(
      String entity, long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        """
        INSERT INTO notification.audit_entries(entity_type, entity_id, action, actor, before_value,
          after_value)
        VALUES (:entity, :id, :action, :actor, CAST(:before AS jsonb), CAST(:after AS jsonb))
        """,
        new MapSqlParameterSource("entity", entity)
            .addValue("id", id)
            .addValue("action", action)
            .addValue("actor", actor)
            .addValue(
                "before", before == null ? null : json.writeValueAsString(before), Types.VARCHAR)
            .addValue("after", json.writeValueAsString(after)));
  }

  private static Alert alert(ResultSet rs, int row) throws SQLException {
    return new Alert(
        rs.getLong("id"),
        AlertType.valueOf(rs.getString("type")),
        AlertLevel.valueOf(rs.getString("niveau")),
        rs.getString("pole_code"),
        rs.getString("entite_type"),
        rs.getLong("entite_id"),
        rs.getString("message"),
        AlertStatus.valueOf(rs.getString("statut")),
        rs.getString("acquittee_par"),
        instant(rs, "acquittee_le"),
        rs.getLong("version"),
        instant(rs, "creee_le"));
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    Timestamp value = rs.getTimestamp(column);
    return value == null ? null : value.toInstant();
  }
}
