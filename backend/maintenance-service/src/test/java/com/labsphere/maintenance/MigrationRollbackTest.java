package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

/**
 * Rollback safety of V2: after V2 has run, the previous release (V1 only, which knows nothing about
 * {@code resolu_par}) must still start and complete the intervention workflow. The transition and
 * history statements below are the previous release's, as written by its {@code
 * JdbcMaintenanceStore} (the update does not set {@code resolu_par}).
 */
class MigrationRollbackTest {
  private static final String PREVIOUS_DECLARE =
      """
      INSERT INTO maintenance.interventions(code, equipement_id, equipement_code, pole_code,
        plan_id, type, criticite, date_panne, description, declarant)
      VALUES (:code, 4, 'CAC-CHIM-RAMAN-001', 'CHIM', NULL, 'CORRECTIVE', 'ELEVEE', :now,
        'Panne', 'user-1')
      RETURNING id
      """;
  private static final String PREVIOUS_TRANSITION =
      """
      UPDATE maintenance.interventions SET statut=:status, technicien=:technician,
        valideur=:validator, prestataire_id=:provider, action_realisee=:action, cout_dh=:cost,
        duree_arret_heures=:downtime, date_debut=:startedAt, date_fin=:endedAt,
        date_remise_service=:returnedAt, version=version+1, updated_at=now()
      WHERE id=:id AND version=:version
      """;
  private static final String PREVIOUS_HISTORY =
      """
      INSERT INTO maintenance.intervention_statuts(intervention_id, ancien_statut,
        nouveau_statut, change_par, commentaire)
      VALUES (:id, :from, :to, :actor, NULL)
      """;
  private static final Timestamp NOW = Timestamp.from(Instant.parse("2026-11-10T08:00:00Z"));

  @TempDir Path previousRelease;

  @Test
  void thePreviousBackendStillStartsAndResolvesAfterV2() throws IOException {
    try (EmbeddedPostgres postgres =
        EmbeddedPostgres.builder()
            .setServerConfig("listen_addresses", "127.0.0.1")
            .setLocaleConfig("locale", "C")
            .start()) {
      new JdbcTemplate(postgres.getPostgresDatabase())
          .execute(
              "CREATE ROLE svc_maintenance LOGIN;"
                  + " CREATE SCHEMA maintenance AUTHORIZATION svc_maintenance");
      DataSource service = postgres.getDatabase("svc_maintenance", "postgres");
      var sql = new NamedParameterJdbcTemplate(service);

      // Previous release in production: V1 only, one intervention already in progress.
      flyway(service, "classpath:db/migration").target("1").load().migrate();
      long inProgress = declare(sql, "INT-2026-0001");
      toInProgress(sql, inProgress);

      // Deploy the new release (V2), then roll the application back.
      assertThat(flyway(service, "classpath:db/migration").load().migrate().migrationsExecuted)
          .isEqualTo(1);
      copyPreviousMigrations();
      assertThat(
              flyway(service, "filesystem:" + previousRelease)
                  .load()
                  .validateWithResult()
                  .validationSuccessful)
          .as("previous release starts against a V2 database")
          .isTrue();

      // The previous backend resolves (manager on the technician's behalf) without resolu_par.
      transition(sql, inProgress, 2, "RESOLUE", "manager-1", null);
      assertThat(row(sql, inProgress))
          .containsEntry("statut", "RESOLUE")
          .containsEntry("resolu_par", "manager-1");

      // Its self-approval is still refused, and nothing changes.
      assertThatThrownBy(() -> transition(sql, inProgress, 3, "VALIDEE", "manager-1", "manager-1"))
          .isInstanceOf(DataIntegrityViolationException.class);
      assertThat(row(sql, inProgress)).containsEntry("statut", "RESOLUE");

      // An independent manager completes the workflow with the previous backend.
      transition(sql, inProgress, 3, "VALIDEE", "manager-2", "manager-2");
      assertThat(row(sql, inProgress))
          .containsEntry("statut", "VALIDEE")
          .containsEntry("valideur", "manager-2")
          .containsEntry("resolu_par", "manager-1");

      // A fresh intervention goes all the way through on the previous backend too.
      long fresh = declare(sql, "INT-2026-0002");
      toInProgress(sql, fresh);
      transition(sql, fresh, 2, "RESOLUE", "tech-1", null);
      transition(sql, fresh, 3, "VALIDEE", "manager-1", "manager-1");
      assertThat(row(sql, fresh))
          .containsEntry("statut", "VALIDEE")
          .containsEntry("resolu_par", "tech-1");
    }
  }

  private static FluentConfiguration flyway(DataSource dataSource, String location) {
    return Flyway.configure()
        .dataSource(dataSource)
        .schemas("maintenance")
        .defaultSchema("maintenance")
        .createSchemas(false)
        .cleanDisabled(true)
        .locations(location);
  }

  private void copyPreviousMigrations() throws IOException {
    String v1 = "V1__maintenance_workflow.sql";
    try (InputStream source =
        Objects.requireNonNull(getClass().getResourceAsStream("/db/migration/" + v1))) {
      Files.copy(source, previousRelease.resolve(v1));
    }
  }

  private static long declare(NamedParameterJdbcTemplate sql, String code) {
    Long id =
        sql.queryForObject(
            PREVIOUS_DECLARE,
            new MapSqlParameterSource("code", code).addValue("now", NOW),
            Long.class);
    return Objects.requireNonNull(id);
  }

  private static void toInProgress(NamedParameterJdbcTemplate sql, long id) {
    update(sql, id, 0, "PRISE_EN_CHARGE", null);
    history(sql, id, "DECLAREE", "PRISE_EN_CHARGE", "manager-1");
    update(sql, id, 1, "EN_COURS", null);
    history(sql, id, "PRISE_EN_CHARGE", "EN_COURS", "tech-1");
  }

  /** One previous-release transition: the row update, then its history entry. */
  private static void transition(
      NamedParameterJdbcTemplate sql,
      long id,
      long version,
      String to,
      String actor,
      String validator) {
    update(sql, id, version, to, validator);
    history(sql, id, "VALIDEE".equals(to) ? "RESOLUE" : "EN_COURS", to, actor);
  }

  private static void update(
      NamedParameterJdbcTemplate sql, long id, long version, String status, String validator) {
    boolean done = "RESOLUE".equals(status) || "VALIDEE".equals(status);
    int changed =
        sql.update(
            PREVIOUS_TRANSITION,
            new MapSqlParameterSource("id", id)
                .addValue("version", version)
                .addValue("status", status)
                .addValue("technician", "tech-1")
                .addValue("validator", validator, Types.VARCHAR)
                .addValue("provider", null, Types.BIGINT)
                .addValue("action", done ? "Lampe remplacée" : null, Types.VARCHAR)
                .addValue("cost", null, Types.NUMERIC)
                .addValue("downtime", null, Types.NUMERIC)
                .addValue(
                    "startedAt", "PRISE_EN_CHARGE".equals(status) ? null : NOW, Types.TIMESTAMP)
                .addValue("endedAt", done ? NOW : null, Types.TIMESTAMP)
                .addValue("returnedAt", "VALIDEE".equals(status) ? NOW : null, Types.TIMESTAMP));
    assertThat(changed).isEqualTo(1);
  }

  private static void history(
      NamedParameterJdbcTemplate sql, long id, String from, String to, String actor) {
    sql.update(
        PREVIOUS_HISTORY,
        new MapSqlParameterSource("id", id)
            .addValue("from", from)
            .addValue("to", to)
            .addValue("actor", actor));
  }

  private static Map<String, Object> row(NamedParameterJdbcTemplate sql, long id) {
    return sql.queryForMap(
        "SELECT statut, valideur, resolu_par FROM maintenance.interventions WHERE id = :id",
        Map.of("id", id));
  }
}
