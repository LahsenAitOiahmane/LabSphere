package com.labsphere.calibration.adapter.out.persistence;

import com.labsphere.calibration.application.CalibrationActor;
import com.labsphere.calibration.application.CalibrationPage;
import com.labsphere.calibration.application.CalibrationStore;
import com.labsphere.calibration.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.calibration.application.Searches.CalibrationSearch;
import com.labsphere.calibration.application.Searches.NonConformitySearch;
import com.labsphere.calibration.application.Searches.PlanSearch;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.CorrectiveAction;
import com.labsphere.calibration.domain.Measure;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.PlanDetails;
import com.labsphere.calibration.domain.Standard;
import com.labsphere.calibration.domain.TrafficLight;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
public class JdbcCalibrationStore implements CalibrationStore {
  private static final String PRODUCER = "calibration-service";
  private static final String SCOPE = "(:global OR pole_code IN (:scopes))";
  private static final String CALIBRATION_FILTER =
      " WHERE "
          + SCOPE
          + """
           AND (:pole IS NULL OR pole_code=:pole)
           AND (:equipment IS NULL OR equipement_id=:equipment)
           AND (:status IS NULL OR statut=:status)
          """;
  private static final String PLAN_FILTER =
      " WHERE actif AND "
          + SCOPE
          + """
           AND (:pole IS NULL OR pole_code=:pole)
           AND (:equipment IS NULL OR equipement_id=:equipment)
           AND (:dueBy IS NULL OR prochaine_echeance<=:dueBy)
          """;
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public JdbcCalibrationStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json, Clock clock) {
    this.jdbc = jdbc;
    this.json = json;
    this.clock = clock;
  }

  // ---------------------------------------------------------------- standards

  @Override
  public List<Standard> standards(int page, int size) {
    return jdbc.query(
        "SELECT * FROM calibration.etalons ORDER BY reference, id LIMIT :limit OFFSET :offset",
        new MapSqlParameterSource("limit", size).addValue("offset", (long) (page - 1) * size),
        this::standard);
  }

  @Override
  public Optional<Standard> findStandard(long id) {
    return first("SELECT * FROM calibration.etalons WHERE id=:id", id, this::standard);
  }

  @Override
  public Standard createStandard(Standard standard, String actor) {
    long id =
        insert(
            """
            INSERT INTO calibration.etalons(reference, designation, fabricant, numero_certificat,
              organisme_etalonnage, date_validite, actif)
            VALUES (:reference, :designation, :manufacturer, :certificate, :body, :validUntil,
              :active)
            RETURNING id
            """,
            new MapSqlParameterSource("reference", standard.reference())
                .addValue("designation", standard.designation())
                .addValue("manufacturer", standard.manufacturer(), Types.VARCHAR)
                .addValue("certificate", standard.certificateNumber(), Types.VARCHAR)
                .addValue("body", standard.calibrationBody(), Types.VARCHAR)
                .addValue("validUntil", standard.validUntil())
                .addValue("active", standard.active()));
    Standard created = findStandard(id).orElseThrow();
    audit("Standard", id, "CREATE", null, created, actor);
    return created;
  }

  // ---------------------------------------------------------------- plans

  @Override
  public Optional<CalibrationPlan> findPlan(long id) {
    return first("SELECT * FROM calibration.plans_etalonnage WHERE id=:id", id, this::plan);
  }

  @Override
  public CalibrationPage<CalibrationPlan> searchPlans(
      PlanSearch search, LocalDate dueBy, CalibrationActor actor) {
    var params =
        scope(actor)
            .addValue("pole", search.pole(), Types.VARCHAR)
            .addValue("equipment", search.equipmentId(), Types.BIGINT)
            .addValue("dueBy", dueBy, Types.DATE);
    return page(
        "calibration.plans_etalonnage",
        PLAN_FILTER,
        "prochaine_echeance, id",
        params,
        search.page(),
        search.size(),
        this::plan);
  }

  @Override
  public CalibrationPlan createPlan(PlanDetails details, EquipmentRef equipment, String actor) {
    long id =
        insert(
            """
            INSERT INTO calibration.plans_etalonnage(equipement_id, equipement_code, pole_code,
              type_etalonnage, parametre, etalon_id, tolerance, unite, periodicite_jours,
              prochaine_echeance)
            VALUES (:equipmentId, :equipmentCode, :pole, :type, :parameter, :standardId,
              :tolerance, :unit, :periodicity, :nextDue)
            RETURNING id
            """,
            planParams(details)
                .addValue("equipmentId", equipment.id())
                .addValue("equipmentCode", equipment.code())
                .addValue("pole", equipment.pole()));
    CalibrationPlan created = findPlan(id).orElseThrow();
    audit("CalibrationPlan", id, "CREATE", null, created, actor);
    outbox("CalibrationPlan", id, "CalibrationPlan.CREATED.v1", planEvent(created, actor));
    return created;
  }

  @Override
  public CalibrationPlan updatePlan(
      CalibrationPlan existing, PlanDetails details, boolean active, String actor) {
    int count =
        jdbc.update(
            """
            UPDATE calibration.plans_etalonnage SET type_etalonnage=:type, parametre=:parameter,
              etalon_id=:standardId, tolerance=:tolerance, unite=:unit,
              periodicite_jours=:periodicity, prochaine_echeance=:nextDue, actif=:active,
              version=version+1, updated_at=now()
            WHERE id=:id AND version=:version AND actif
            """,
            planParams(details)
                .addValue("active", active)
                .addValue("id", existing.id())
                .addValue("version", existing.version()));
    requireOne(count);
    CalibrationPlan updated = findPlan(existing.id()).orElseThrow();
    audit("CalibrationPlan", updated.id(), active ? "UPDATE" : "ARCHIVE", existing, updated, actor);
    outbox(
        "CalibrationPlan",
        updated.id(),
        active ? "CalibrationPlan.UPDATED.v1" : "CalibrationPlan.DEACTIVATED.v1",
        planEvent(updated, actor));
    return updated;
  }

  @Override
  public List<CalibrationPlan> activePlansDueBy(LocalDate limit, int max) {
    return jdbc.query(
        """
        SELECT * FROM calibration.plans_etalonnage
        WHERE actif AND prochaine_echeance<=:limit ORDER BY prochaine_echeance, id LIMIT :max
        """,
        new MapSqlParameterSource("limit", limit).addValue("max", max),
        this::plan);
  }

  @Override
  public List<CalibrationPlan> activePlansFor(long equipmentId) {
    return jdbc.query(
        "SELECT * FROM calibration.plans_etalonnage WHERE actif AND equipement_id=:id ORDER BY id",
        Map.of("id", equipmentId),
        this::plan);
  }

  @Override
  public boolean recordDeadline(CalibrationPlan plan, CalibrationPlan.Deadline kind, String actor) {
    int inserted =
        jdbc.update(
            """
            INSERT INTO calibration.plan_alertes(plan_id, echeance, nature)
            VALUES (:plan, :due, :kind) ON CONFLICT DO NOTHING
            """,
            new MapSqlParameterSource("plan", plan.id())
                .addValue("due", plan.details().nextDueDate())
                .addValue("kind", kind.name()));
    if (inserted == 0) return false;
    Map<String, Object> payload = planEvent(plan, actor);
    payload.put("deadline", kind.name());
    outbox("CalibrationPlan", plan.id(), "CalibrationPlan." + kind.name() + ".v1", payload);
    return true;
  }

  private Map<String, Object> planEvent(CalibrationPlan plan, String actor) {
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, plan.version());
    payload.put("planId", plan.id());
    payload.put("equipmentId", plan.equipmentId());
    payload.put("pole", plan.pole());
    payload.put("calibrationType", plan.details().calibrationType());
    payload.put("nextDueDate", plan.details().nextDueDate().toString());
    payload.put("active", plan.active());
    return payload;
  }

  private static MapSqlParameterSource planParams(PlanDetails d) {
    return new MapSqlParameterSource("type", d.calibrationType())
        .addValue("parameter", d.parameter())
        .addValue("standardId", d.standardId(), Types.BIGINT)
        .addValue("tolerance", d.tolerance())
        .addValue("unit", d.unit(), Types.VARCHAR)
        .addValue("periodicity", d.periodicityDays())
        .addValue("nextDue", d.nextDueDate());
  }

  // ---------------------------------------------------------------- calibrations

  @Override
  public Optional<Calibration> findCalibration(long id) {
    return first("SELECT * FROM calibration.etalonnages WHERE id=:id", id, this::calibration);
  }

  @Override
  public CalibrationPage<Calibration> searchCalibrations(
      CalibrationSearch search, CalibrationActor actor) {
    var params =
        scope(actor)
            .addValue("pole", search.pole(), Types.VARCHAR)
            .addValue("equipment", search.equipmentId(), Types.BIGINT)
            .addValue(
                "status", search.status() == null ? null : search.status().name(), Types.VARCHAR);
    return page(
        "calibration.etalonnages",
        CALIBRATION_FILTER,
        "date_etalonnage DESC, id DESC",
        params,
        search.page(),
        search.size(),
        this::calibration);
  }

  @Override
  public Calibration createCalibration(Draft draft, EquipmentRef equipment, String actor) {
    String prefix =
        "CAL-" + draft.calibrationDate().getYear() + "-" + draft.calibrationType() + "-";
    String code = prefix + String.format(Locale.ROOT, "%03d", nextSequence(prefix));
    long id =
        insert(
            """
            INSERT INTO calibration.etalonnages(code, equipement_id, equipement_code, pole_code,
              plan_id, etalon_id, type_etalonnage, date_etalonnage, operateur, remarques)
            VALUES (:code, :equipmentId, :equipmentCode, :pole, :planId, :standardId, :type,
              :date, :actor, :remarks)
            RETURNING id
            """,
            new MapSqlParameterSource("code", code)
                .addValue("equipmentId", equipment.id())
                .addValue("equipmentCode", equipment.code())
                .addValue("pole", equipment.pole())
                .addValue("planId", draft.planId(), Types.BIGINT)
                .addValue("standardId", draft.standardId(), Types.BIGINT)
                .addValue("type", draft.calibrationType())
                .addValue("date", draft.calibrationDate())
                .addValue("actor", actor)
                .addValue("remarks", draft.remarks(), Types.VARCHAR));
    Calibration created = findCalibration(id).orElseThrow();
    audit("Calibration", id, "CREATE", null, created, actor);
    outbox("Calibration", id, "Calibration.BROUILLON.v1", calibrationEvent(created, actor));
    return created;
  }

  @Override
  public List<Measure> measures(long calibrationId) {
    return jdbc.query(
        """
        SELECT parametre, valeur_reference, valeur_mesuree, tolerance, unite, incertitude
        FROM calibration.etalonnage_mesures WHERE etalonnage_id=:id ORDER BY id
        """,
        Map.of("id", calibrationId),
        (rs, row) ->
            new Measure(
                rs.getString("parametre"),
                rs.getBigDecimal("valeur_reference"),
                rs.getBigDecimal("valeur_mesuree"),
                rs.getBigDecimal("tolerance"),
                rs.getString("unite"),
                rs.getBigDecimal("incertitude")));
  }

  @Override
  public Calibration saveMeasures(
      Calibration before, Calibration after, List<Measure> measures, String actor) {
    Calibration stored = update(before, after);
    // The freeze trigger only allows this while the calibration is BROUILLON/SAISI.
    jdbc.update(
        "DELETE FROM calibration.etalonnage_mesures WHERE etalonnage_id=:id",
        Map.of("id", stored.id()));
    for (Measure m : measures) {
      jdbc.update(
          """
          INSERT INTO calibration.etalonnage_mesures(etalonnage_id, parametre, valeur_reference,
            valeur_mesuree, tolerance, unite, incertitude)
          VALUES (:id, :parameter, :reference, :measured, :tolerance, :unit, :uncertainty)
          """,
          new MapSqlParameterSource("id", stored.id())
              .addValue("parameter", m.parameter())
              .addValue("reference", m.referenceValue())
              .addValue("measured", m.measuredValue())
              .addValue("tolerance", m.tolerance())
              .addValue("unit", m.unit(), Types.VARCHAR)
              .addValue("uncertainty", m.uncertainty(), Types.NUMERIC));
    }
    Map<String, Object> after2 = new LinkedHashMap<>();
    after2.put("calibration", stored);
    after2.put("measures", measures);
    audit("Calibration", stored.id(), "MEASURES", before, after2, actor);
    outbox("Calibration", stored.id(), "Calibration.SAISI.v1", calibrationEvent(stored, actor));
    return stored;
  }

  @Override
  public Calibration transition(Calibration before, Calibration after, String actor) {
    Calibration stored = update(before, after);
    audit("Calibration", stored.id(), stored.status().name(), before, stored, actor);
    String type =
        switch (stored.status()) {
          case VALIDE -> "EtalonnageValide.v1";
          case NON_CONFORME -> "EtalonnageNonConforme.v1";
          default -> "Calibration." + stored.status().name() + ".v1";
        };
    outbox("Calibration", stored.id(), type, calibrationEvent(stored, actor));
    return stored;
  }

  private Calibration update(Calibration before, Calibration after) {
    int count =
        jdbc.update(
            """
            UPDATE calibration.etalonnages SET statut=:status, conformite=:conformity,
              incertitude_globale=:uncertainty, decision_par=:decider, decision_le=:decidedAt,
              signature_hash=:hash, date_prochaine=:next, certificat_document_id=:certificate,
              version=version+1, updated_at=now()
            WHERE id=:id AND version=:version
            """,
            new MapSqlParameterSource("status", after.status().name())
                .addValue("conformity", after.conformity().name())
                .addValue("uncertainty", after.globalUncertainty(), Types.NUMERIC)
                .addValue("decider", after.decidedBy(), Types.VARCHAR)
                .addValue("decidedAt", time(after.decidedAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("hash", after.signatureHash(), Types.CHAR)
                .addValue("next", after.nextDate(), Types.DATE)
                .addValue("certificate", after.certificateDocumentId(), Types.BIGINT)
                .addValue("id", before.id())
                .addValue("version", before.version()));
    requireOne(count);
    return findCalibration(before.id()).orElseThrow();
  }

  @Override
  public Optional<Conformity> lastDecision(long equipmentId) {
    return jdbc
        .query(
            """
            SELECT conformite FROM calibration.etalonnages
            WHERE equipement_id=:id AND statut IN ('VALIDE','NON_CONFORME')
            ORDER BY date_etalonnage DESC, decision_le DESC, id DESC LIMIT 1
            """,
            Map.of("id", equipmentId),
            (rs, row) -> Conformity.valueOf(rs.getString(1)))
        .stream()
        .findFirst();
  }

  private Map<String, Object> calibrationEvent(Calibration c, String actor) {
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, c.version());
    payload.put("calibrationId", c.id());
    payload.put("code", c.code());
    payload.put("equipmentId", c.equipmentId());
    payload.put("pole", c.pole());
    payload.put("status", c.status().name());
    payload.put("conformity", c.conformity().name());
    payload.put("nextDate", c.nextDate() == null ? null : c.nextDate().toString());
    payload.put("certificateDocumentId", c.certificateDocumentId());
    return payload;
  }

  // ---------------------------------------------------------------- non-conformities

  @Override
  public Optional<NonConformity> findNonConformity(long id) {
    return first("SELECT * FROM calibration.non_conformites WHERE id=:id", id, this::nc);
  }

  @Override
  public CalibrationPage<NonConformity> searchNonConformities(
      NonConformitySearch search, CalibrationActor actor) {
    var params =
        scope(actor)
            .addValue("pole", search.pole(), Types.VARCHAR)
            .addValue("equipment", search.equipmentId(), Types.BIGINT)
            .addValue(
                "status", search.status() == null ? null : search.status().name(), Types.VARCHAR);
    return page(
        "calibration.non_conformites",
        CALIBRATION_FILTER,
        "id DESC",
        params,
        search.page(),
        search.size(),
        this::nc);
  }

  @Override
  public NonConformity openNonConformity(
      NonConformity.Opening opening, String equipmentCode, String pole, String actor) {
    String prefix = "NC-" + LocalDate.now(clock).getYear() + "-";
    String code = prefix + String.format(Locale.ROOT, "%03d", nextSequence(prefix));
    long id =
        insert(
            """
            INSERT INTO calibration.non_conformites(code, equipement_id, equipement_code,
              pole_code, etalonnage_id, intervention_id, origine, gravite, description,
              ouverte_par)
            VALUES (:code, :equipmentId, :equipmentCode, :pole, :calibrationId, :interventionId,
              :origin, :gravity, :description, :actor)
            RETURNING id
            """,
            new MapSqlParameterSource("code", code)
                .addValue("equipmentId", opening.equipmentId())
                .addValue("equipmentCode", equipmentCode)
                .addValue("pole", pole)
                .addValue("calibrationId", opening.calibrationId(), Types.BIGINT)
                .addValue("interventionId", opening.interventionId(), Types.BIGINT)
                .addValue("origin", opening.origin().name())
                .addValue("gravity", opening.gravity().name())
                .addValue("description", opening.description())
                .addValue("actor", actor));
    NonConformity created = findNonConformity(id).orElseThrow();
    audit("NonConformity", id, "CREATE", null, created, actor);
    outbox("NonConformity", id, "NonConformite.OUVERTE.v1", ncEvent(created, actor));
    return created;
  }

  @Override
  public NonConformity transition(NonConformity before, NonConformity after, String actor) {
    int count =
        jdbc.update(
            """
            UPDATE calibration.non_conformites SET statut=:status, cause=:cause,
              analyse_impact=:impact, cloturee_par=:closedBy, cloturee_le=:closedAt,
              version=version+1, updated_at=now()
            WHERE id=:id AND version=:version
            """,
            new MapSqlParameterSource("status", after.status().name())
                .addValue("cause", after.cause(), Types.VARCHAR)
                .addValue("impact", after.impactAnalysis(), Types.VARCHAR)
                .addValue("closedBy", after.closedBy(), Types.VARCHAR)
                .addValue("closedAt", time(after.closedAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("id", before.id())
                .addValue("version", before.version()));
    requireOne(count);
    NonConformity stored = findNonConformity(before.id()).orElseThrow();
    audit("NonConformity", stored.id(), stored.status().name(), before, stored, actor);
    outbox(
        "NonConformity",
        stored.id(),
        "NonConformite." + stored.status().name() + ".v1",
        ncEvent(stored, actor));
    return stored;
  }

  @Override
  public List<NonConformity> openNonConformitiesFor(long equipmentId) {
    return jdbc.query(
        """
        SELECT * FROM calibration.non_conformites
        WHERE equipement_id=:id AND statut<>'CLOTUREE' ORDER BY id
        """,
        Map.of("id", equipmentId),
        this::nc);
  }

  @Override
  public List<CorrectiveAction> actions(long nonConformityId) {
    return jdbc.query(
        "SELECT * FROM calibration.actions_correctives WHERE non_conformite_id=:id ORDER BY id",
        Map.of("id", nonConformityId),
        this::action);
  }

  @Override
  public Optional<CorrectiveAction> findAction(long id) {
    return first("SELECT * FROM calibration.actions_correctives WHERE id=:id", id, this::action);
  }

  @Override
  public CorrectiveAction addAction(CorrectiveAction action, String actor) {
    long id =
        insert(
            """
            INSERT INTO calibration.actions_correctives(non_conformite_id, type, description,
              responsable, echeance)
            VALUES (:nc, :type, :description, :responsible, :dueDate)
            RETURNING id
            """,
            new MapSqlParameterSource("nc", action.nonConformityId())
                .addValue("type", action.type().name())
                .addValue("description", action.description())
                .addValue("responsible", action.responsible())
                .addValue("dueDate", action.dueDate(), Types.DATE));
    CorrectiveAction created = findAction(id).orElseThrow();
    audit("CorrectiveAction", id, "CREATE", null, created, actor);
    return created;
  }

  @Override
  public CorrectiveAction completeAction(CorrectiveAction action, String actor, Instant at) {
    int count =
        jdbc.update(
            """
            UPDATE calibration.actions_correctives SET statut='TERMINEE', terminee_par=:actor,
              terminee_le=:at
            WHERE id=:id AND statut='A_FAIRE'
            """,
            new MapSqlParameterSource("actor", actor)
                .addValue("at", time(at), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("id", action.id()));
    requireOne(count);
    CorrectiveAction done = findAction(action.id()).orElseThrow();
    audit("CorrectiveAction", done.id(), "UPDATE", action, done, actor);
    return done;
  }

  private Map<String, Object> ncEvent(NonConformity nc, String actor) {
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, nc.version());
    payload.put("nonConformityId", nc.id());
    payload.put("code", nc.code());
    payload.put("equipmentId", nc.equipmentId());
    payload.put("pole", nc.pole());
    payload.put("gravity", nc.gravity().name());
    payload.put("status", nc.status().name());
    payload.put("calibrationId", nc.calibrationId());
    payload.put("interventionId", nc.interventionId());
    return payload;
  }

  // ---------------------------------------------------------------- traffic light

  @Override
  public Optional<EquipmentStatus> findStatus(long equipmentId) {
    return first(
        "SELECT * FROM calibration.statuts_equipements WHERE equipement_id=:id",
        equipmentId,
        (rs, row) ->
            new EquipmentStatus(
                rs.getLong("equipement_id"),
                rs.getString("pole_code"),
                TrafficLight.Light.valueOf(rs.getString("statut")),
                List.of(json.readValue(rs.getString("motifs"), String[].class)),
                instant(rs, "calcule_le")));
  }

  @Override
  public boolean saveStatus(Scope scope, TrafficLight.Result result, String actor) {
    List<String> previous =
        jdbc.query(
            """
            SELECT statut FROM calibration.statuts_equipements
            WHERE equipement_id=:id FOR UPDATE
            """,
            Map.of("id", scope.equipmentId()),
            (rs, row) -> rs.getString(1));
    List<String> reasons = result.reasons().stream().map(Enum::name).toList();
    jdbc.update(
        """
        INSERT INTO calibration.statuts_equipements(equipement_id, pole_code, statut, motifs,
          calcule_le)
        VALUES (:id, :pole, :light, CAST(:reasons AS jsonb), now())
        ON CONFLICT (equipement_id) DO UPDATE SET pole_code=EXCLUDED.pole_code,
          statut=EXCLUDED.statut, motifs=EXCLUDED.motifs, calcule_le=EXCLUDED.calcule_le
        """,
        new MapSqlParameterSource("id", scope.equipmentId())
            .addValue("pole", scope.pole())
            .addValue("light", result.light().name())
            .addValue("reasons", json.writeValueAsString(reasons)));
    String before = previous.isEmpty() ? null : previous.getFirst();
    if (result.light().name().equals(before)) return false;
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, 0);
    payload.put("equipmentId", scope.equipmentId());
    payload.put("pole", scope.pole());
    payload.put("previous", before);
    payload.put("status", result.light().name());
    payload.put("reasons", reasons);
    outbox("EquipmentStatus", scope.equipmentId(), "StatutEquipementChange.v1", payload);
    return true;
  }

  @Override
  public List<Scope> evaluatedEquipments() {
    return jdbc.query(
        """
        SELECT DISTINCT ON (equipement_id) equipement_id, pole_code FROM (
          SELECT equipement_id, pole_code FROM calibration.plans_etalonnage WHERE actif
          UNION ALL
          SELECT equipement_id, pole_code FROM calibration.non_conformites
            WHERE statut<>'CLOTUREE'
          UNION ALL
          SELECT equipement_id, pole_code FROM calibration.statuts_equipements
        ) scopes ORDER BY equipement_id
        """,
        Map.of(),
        (rs, row) -> new Scope(rs.getLong(1), rs.getString(2)));
  }

  // ---------------------------------------------------------------- shared helpers

  private long insert(String sql, MapSqlParameterSource params) {
    return Objects.requireNonNull(jdbc.queryForObject(sql, params, Long.class));
  }

  private <T> Optional<T> first(String sql, long id, RowMapper<T> mapper) {
    return jdbc.query(sql, Map.of("id", id), mapper).stream().findFirst();
  }

  private long nextSequence(String prefix) {
    return Objects.requireNonNull(
        jdbc.queryForObject(
            """
            INSERT INTO calibration.code_sequences(prefixe, dernier_numero) VALUES (:prefix, 1)
            ON CONFLICT (prefixe)
            DO UPDATE SET dernier_numero=calibration.code_sequences.dernier_numero+1
            RETURNING dernier_numero
            """,
            Map.of("prefix", prefix),
            Long.class));
  }

  private <T> CalibrationPage<T> page(
      String table,
      String filter,
      String order,
      MapSqlParameterSource params,
      int requestedPage,
      int size,
      RowMapper<T> mapper) {
    long total =
        Objects.requireNonNull(
            jdbc.queryForObject("SELECT count(*) FROM " + table + filter, params, Long.class));
    int page = (int) Math.min(requestedPage, Math.max(1, (total + size - 1) / size));
    params.addValue("limit", size).addValue("offset", (long) (page - 1) * size);
    List<T> items =
        jdbc.query(
            "SELECT * FROM "
                + table
                + filter
                + " ORDER BY "
                + order
                + " LIMIT :limit OFFSET :offset",
            params,
            mapper);
    return new CalibrationPage<>(items, total, page, size);
  }

  private static MapSqlParameterSource scope(CalibrationActor actor) {
    return new MapSqlParameterSource("global", actor.globalRead())
        .addValue("scopes", actor.poles().isEmpty() ? List.of("__NONE__") : actor.poles());
  }

  private static void requireOne(int count) {
    if (count != 1) throw CalibrationException.conflict("Modification concurrente. Rechargez.");
  }

  private Map<String, Object> envelope(UUID eventId, String actor, long aggregateVersion) {
    Map<String, Object> payload = new LinkedHashMap<>();
    payload.put("id", eventId);
    payload.put("schemaVersion", 1);
    payload.put("producer", PRODUCER);
    payload.put("actor", actor);
    payload.put("aggregateVersion", aggregateVersion);
    payload.put("occurredAt", clock.instant().toString());
    return payload;
  }

  private void outbox(String aggregate, long id, String type, Map<String, Object> payload) {
    jdbc.update(
        """
        INSERT INTO calibration.outbox_events(id, aggregate_type, aggregate_id, event_type, payload)
        VALUES (:id, :aggregate, :aggregateId, :type, CAST(:payload AS jsonb))
        """,
        new MapSqlParameterSource("id", payload.get("id"))
            .addValue("aggregate", aggregate)
            .addValue("aggregateId", id)
            .addValue("type", type)
            .addValue("payload", json.writeValueAsString(payload)));
  }

  private void audit(
      String entity, long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        """
        INSERT INTO calibration.audit_entries(entity_type, entity_id, action, actor,
          before_value, after_value)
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

  private static OffsetDateTime time(Instant value) {
    return value == null ? null : OffsetDateTime.ofInstant(value, ZoneOffset.UTC);
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    Timestamp value = rs.getTimestamp(column);
    return value == null ? null : value.toInstant();
  }

  private static Long nullableLong(ResultSet rs, String column) throws SQLException {
    long value = rs.getLong(column);
    return rs.wasNull() ? null : value;
  }

  private Standard standard(ResultSet rs, int row) throws SQLException {
    return new Standard(
        rs.getLong("id"),
        rs.getString("reference"),
        rs.getString("designation"),
        rs.getString("fabricant"),
        rs.getString("numero_certificat"),
        rs.getString("organisme_etalonnage"),
        rs.getObject("date_validite", LocalDate.class),
        rs.getBoolean("actif"));
  }

  private CalibrationPlan plan(ResultSet rs, int row) throws SQLException {
    return new CalibrationPlan(
        rs.getLong("id"),
        rs.getLong("equipement_id"),
        rs.getString("equipement_code"),
        rs.getString("pole_code"),
        new PlanDetails(
            rs.getString("type_etalonnage"),
            rs.getString("parametre"),
            nullableLong(rs, "etalon_id"),
            rs.getBigDecimal("tolerance"),
            rs.getString("unite"),
            rs.getInt("periodicite_jours"),
            rs.getObject("prochaine_echeance", LocalDate.class)),
        rs.getBoolean("actif"),
        rs.getLong("version"),
        instant(rs, "created_at"),
        instant(rs, "updated_at"));
  }

  private Calibration calibration(ResultSet rs, int row) throws SQLException {
    return new Calibration(
        rs.getLong("id"),
        rs.getString("code"),
        rs.getLong("equipement_id"),
        rs.getString("equipement_code"),
        rs.getString("pole_code"),
        nullableLong(rs, "plan_id"),
        nullableLong(rs, "etalon_id"),
        rs.getString("type_etalonnage"),
        rs.getObject("date_etalonnage", LocalDate.class),
        rs.getString("operateur"),
        CalibrationStatus.valueOf(rs.getString("statut")),
        Conformity.valueOf(rs.getString("conformite")),
        rs.getBigDecimal("incertitude_globale"),
        rs.getString("decision_par"),
        instant(rs, "decision_le"),
        rs.getString("signature_hash"),
        rs.getObject("date_prochaine", LocalDate.class),
        nullableLong(rs, "certificat_document_id"),
        rs.getString("remarques"),
        rs.getLong("version"),
        instant(rs, "created_at"),
        instant(rs, "updated_at"));
  }

  private NonConformity nc(ResultSet rs, int row) throws SQLException {
    return new NonConformity(
        rs.getLong("id"),
        rs.getString("code"),
        rs.getLong("equipement_id"),
        rs.getString("equipement_code"),
        rs.getString("pole_code"),
        nullableLong(rs, "etalonnage_id"),
        nullableLong(rs, "intervention_id"),
        NonConformity.Origin.valueOf(rs.getString("origine")),
        NonConformity.Gravity.valueOf(rs.getString("gravite")),
        rs.getString("description"),
        rs.getString("cause"),
        rs.getString("analyse_impact"),
        NonConformity.Status.valueOf(rs.getString("statut")),
        rs.getString("ouverte_par"),
        instant(rs, "ouverte_le"),
        rs.getString("cloturee_par"),
        instant(rs, "cloturee_le"),
        rs.getLong("version"),
        instant(rs, "updated_at"));
  }

  private CorrectiveAction action(ResultSet rs, int row) throws SQLException {
    return new CorrectiveAction(
        rs.getLong("id"),
        rs.getLong("non_conformite_id"),
        CorrectiveAction.Type.valueOf(rs.getString("type")),
        rs.getString("description"),
        rs.getString("responsable"),
        rs.getObject("echeance", LocalDate.class),
        "TERMINEE".equals(rs.getString("statut")),
        rs.getString("terminee_par"),
        instant(rs, "terminee_le"));
  }
}
