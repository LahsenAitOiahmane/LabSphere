package com.labsphere.maintenance.adapter.out.persistence;

import com.labsphere.maintenance.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.maintenance.application.MaintenanceActor;
import com.labsphere.maintenance.application.MaintenancePage;
import com.labsphere.maintenance.application.MaintenanceStore;
import com.labsphere.maintenance.application.Searches.InterventionSearch;
import com.labsphere.maintenance.application.Searches.PlanSearch;
import com.labsphere.maintenance.domain.Criticality;
import com.labsphere.maintenance.domain.Intervention;
import com.labsphere.maintenance.domain.InterventionDeclaration;
import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.InterventionType;
import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.MaintenancePlan;
import com.labsphere.maintenance.domain.PlanDetails;
import com.labsphere.maintenance.domain.Provider;
import com.labsphere.maintenance.domain.Resolution.PartUsage;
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
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
public class JdbcMaintenanceStore implements MaintenanceStore {
  private static final String PRODUCER = "maintenance-service";
  private static final String SCOPE = "(:global OR pole_code IN (:scopes))";
  private static final String INTERVENTION_FILTER =
      " WHERE "
          + SCOPE
          + """
           AND (:pole IS NULL OR pole_code=:pole)
           AND (:equipment IS NULL OR equipement_id=:equipment)
           AND (:status IS NULL OR statut=:status)
           AND (NOT :mine OR technicien=:me)
          """;
  private static final String PLAN_FILTER =
      " WHERE actif AND "
          + SCOPE
          + """
           AND (:pole IS NULL OR pole_code=:pole)
           AND (:equipment IS NULL OR equipement_id=:equipment)
           AND (:dueBy IS NULL OR prochaine_date<=:dueBy)
          """;
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;
  private final Clock clock;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public JdbcMaintenanceStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json, Clock clock) {
    this.jdbc = jdbc;
    this.json = json;
    this.clock = clock;
  }

  // ---------------------------------------------------------------- interventions

  @Override
  public Optional<Intervention> findIntervention(long id) {
    return jdbc
        .query(
            "SELECT * FROM maintenance.interventions WHERE id=:id",
            Map.of("id", id),
            this::intervention)
        .stream()
        .findFirst();
  }

  @Override
  public MaintenancePage<Intervention> searchInterventions(
      InterventionSearch search, MaintenanceActor actor) {
    var params =
        scope(actor)
            .addValue("pole", search.pole(), Types.VARCHAR)
            .addValue("equipment", search.equipmentId(), Types.BIGINT)
            .addValue(
                "status", search.status() == null ? null : search.status().name(), Types.VARCHAR)
            .addValue("mine", search.mine())
            .addValue("me", actor.subject());
    return page(
        "maintenance.interventions",
        INTERVENTION_FILTER,
        "id DESC",
        params,
        search.page(),
        search.size(),
        this::intervention);
  }

  @Override
  public Intervention declare(
      InterventionDeclaration declaration, EquipmentRef equipment, UUID requestKey, String actor) {
    Map<String, Object> requestValue = new LinkedHashMap<>();
    requestValue.put("declaration", declaration);
    requestValue.put("equipmentId", equipment.id());
    var request =
        new MapSqlParameterSource("actor", actor)
            .addValue("key", requestKey)
            .addValue("request", json.writeValueAsString(requestValue));
    // Serialize retries for the same actor/key, including concurrent first requests.
    jdbc.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(:lock, 0))",
        Map.of("lock", "maintenance:" + actor + ":" + requestKey),
        rs -> {});
    var replay =
        jdbc.query(
            """
            SELECT request_value = CAST(:request AS jsonb) AS matches, response_value::text
            FROM maintenance.creation_requests WHERE actor=:actor AND request_key=:key
            """,
            request,
            (rs, row) -> {
              if (!rs.getBoolean("matches"))
                throw MaintenanceException.conflict(
                    "Clé d’idempotence déjà utilisée pour une autre demande.");
              return json.readValue(rs.getString("response_value"), Intervention.class);
            });
    if (!replay.isEmpty()) return replay.getFirst();

    String prefix = "INT-" + LocalDate.now(clock).getYear() + "-";
    String code = prefix + String.format(Locale.ROOT, "%04d", nextSequence(prefix));
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO maintenance.interventions(code, equipement_id, equipement_code,
                  pole_code, plan_id, type, criticite, date_panne, description, declarant)
                VALUES (:code, :equipmentId, :equipmentCode, :pole, :planId, :type, :criticality,
                  :failureAt, :description, :actor)
                RETURNING id
                """,
                new MapSqlParameterSource("code", code)
                    .addValue("equipmentId", equipment.id())
                    .addValue("equipmentCode", equipment.code())
                    .addValue("pole", equipment.pole())
                    .addValue("planId", declaration.planId(), Types.BIGINT)
                    .addValue("type", declaration.type().name())
                    .addValue("criticality", declaration.criticality().name())
                    .addValue(
                        "failureAt", time(declaration.failureAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                    .addValue("description", declaration.description())
                    .addValue("actor", actor),
                Long.class));
    Intervention created = findIntervention(id).orElseThrow();
    statusChange(id, null, InterventionStatus.DECLAREE, actor, null);
    audit("Intervention", id, "CREATE", null, created, actor);
    outbox("Intervention", id, "Intervention.DECLAREE.v1", interventionEvent(created, actor));
    jdbc.update(
        """
        INSERT INTO maintenance.creation_requests(actor, request_key, request_value, response_value)
        VALUES (:actor, :key, CAST(:request AS jsonb), CAST(:response AS jsonb))
        """,
        request.addValue("response", json.writeValueAsString(created)));
    return created;
  }

  @Override
  public Intervention transition(
      Intervention before,
      Intervention after,
      String actor,
      String comment,
      List<PartUsage> parts) {
    int count =
        jdbc.update(
            """
            UPDATE maintenance.interventions SET statut=:status, technicien=:technician,
              valideur=:validator, resolu_par=:resolver, prestataire_id=:provider,
              action_realisee=:action, cout_dh=:cost, duree_arret_heures=:downtime, date_debut=:startedAt, date_fin=:endedAt,
              date_remise_service=:returnedAt, version=version+1, updated_at=now()
            WHERE id=:id AND version=:version
            """,
            new MapSqlParameterSource("status", after.status().name())
                .addValue("technician", after.technician(), Types.VARCHAR)
                .addValue("validator", after.validatedBy(), Types.VARCHAR)
                .addValue("resolver", after.resolvedBy(), Types.VARCHAR)
                .addValue("provider", after.providerId(), Types.BIGINT)
                .addValue("action", after.actionTaken(), Types.VARCHAR)
                .addValue("cost", after.cost(), Types.NUMERIC)
                .addValue("downtime", after.downtimeHours(), Types.NUMERIC)
                .addValue("startedAt", time(after.startedAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("endedAt", time(after.endedAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue(
                    "returnedAt", time(after.returnedToServiceAt()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("id", before.id())
                .addValue("version", before.version()));
    if (count != 1) throw MaintenanceException.conflict("Modification concurrente. Rechargez.");
    Intervention stored = findIntervention(before.id()).orElseThrow();
    statusChange(stored.id(), before.status(), stored.status(), actor, comment);
    for (PartUsage part : parts) recordPart(stored, part, actor);
    audit("Intervention", stored.id(), stored.status().name(), before, stored, actor);
    outbox(
        "Intervention",
        stored.id(),
        "Intervention." + stored.status().name() + ".v1",
        interventionEvent(stored, actor));
    return stored;
  }

  @Override
  public List<StatusChange> history(long interventionId) {
    return jdbc.query(
        """
        SELECT ancien_statut, nouveau_statut, change_par, change_le, commentaire
        FROM maintenance.intervention_statuts WHERE intervention_id=:id ORDER BY id
        """,
        Map.of("id", interventionId),
        (rs, row) -> {
          String from = rs.getString("ancien_statut");
          return new StatusChange(
              from == null ? null : InterventionStatus.valueOf(from),
              InterventionStatus.valueOf(rs.getString("nouveau_statut")),
              rs.getString("change_par"),
              instant(rs, "change_le"),
              rs.getString("commentaire"));
        });
  }

  @Override
  public List<RecordedPart> parts(long interventionId) {
    return jdbc.query(
        """
        SELECT produit_id, reference_snapshot, quantite, event_id, created_at
        FROM maintenance.intervention_pieces WHERE intervention_id=:id ORDER BY id
        """,
        Map.of("id", interventionId),
        (rs, row) ->
            new RecordedPart(
                rs.getLong("produit_id"),
                rs.getString("reference_snapshot"),
                rs.getBigDecimal("quantite"),
                rs.getObject("event_id", UUID.class),
                instant(rs, "created_at")));
  }

  /** A part declaration and its PieceUsed.v1 event commit together; stock owns inventory. */
  private void recordPart(Intervention intervention, PartUsage part, String actor) {
    UUID eventId = UUID.randomUUID();
    jdbc.update(
        """
        INSERT INTO maintenance.intervention_pieces(intervention_id, produit_id,
          reference_snapshot, quantite, event_id)
        VALUES (:intervention, :product, :reference, :quantity, :eventId)
        """,
        new MapSqlParameterSource("intervention", intervention.id())
            .addValue("product", part.productId())
            .addValue("reference", part.reference(), Types.VARCHAR)
            .addValue("quantity", part.quantity())
            .addValue("eventId", eventId));
    Map<String, Object> payload = envelope(eventId, actor, intervention.version());
    payload.put("interventionId", intervention.id());
    payload.put("interventionCode", intervention.code());
    payload.put("equipmentId", intervention.equipmentId());
    payload.put("productId", part.productId());
    payload.put("reference", part.reference());
    payload.put("quantity", part.quantity());
    outbox(eventId, "Intervention", intervention.id(), "PieceUsed.v1", payload);
  }

  private void statusChange(
      long id, InterventionStatus from, InterventionStatus to, String actor, String comment) {
    jdbc.update(
        """
        INSERT INTO maintenance.intervention_statuts(intervention_id, ancien_statut,
          nouveau_statut, change_par, commentaire)
        VALUES (:id, :from, :to, :actor, :comment)
        """,
        new MapSqlParameterSource("id", id)
            .addValue("from", from == null ? null : from.name(), Types.VARCHAR)
            .addValue("to", to.name())
            .addValue("actor", actor)
            .addValue("comment", comment, Types.VARCHAR));
  }

  private Map<String, Object> interventionEvent(Intervention item, String actor) {
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, item.version());
    payload.put("interventionId", item.id());
    payload.put("code", item.code());
    payload.put("equipmentId", item.equipmentId());
    payload.put("pole", item.pole());
    payload.put("type", item.type().name());
    payload.put("criticality", item.criticality().name());
    payload.put("status", item.status().name());
    payload.put("planId", item.planId());
    return payload;
  }

  // ---------------------------------------------------------------- plans

  @Override
  public Optional<MaintenancePlan> findPlan(long id) {
    return jdbc
        .query(
            "SELECT * FROM maintenance.plans_maintenance WHERE id=:id",
            Map.of("id", id),
            this::plan)
        .stream()
        .findFirst();
  }

  @Override
  public MaintenancePage<MaintenancePlan> searchPlans(
      PlanSearch search, LocalDate dueBy, MaintenanceActor actor) {
    var params =
        scope(actor)
            .addValue("pole", search.pole(), Types.VARCHAR)
            .addValue("equipment", search.equipmentId(), Types.BIGINT)
            .addValue("dueBy", dueBy, Types.DATE);
    return page(
        "maintenance.plans_maintenance",
        PLAN_FILTER,
        "prochaine_date, id",
        params,
        search.page(),
        search.size(),
        this::plan);
  }

  @Override
  public MaintenancePlan createPlan(PlanDetails details, EquipmentRef equipment, String actor) {
    String prefix = "MAINT-" + LocalDate.now(clock).getYear() + "-" + equipment.type() + "-";
    String code = prefix + String.format(Locale.ROOT, "%03d", nextSequence(prefix));
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO maintenance.plans_maintenance(code, equipement_id, equipement_code,
                  pole_code, libelle, frequence_jours, derniere_date, prochaine_date)
                VALUES (:code, :equipmentId, :equipmentCode, :pole, :label, :frequency,
                  :lastDate, :nextDate)
                RETURNING id
                """,
                planParams(details)
                    .addValue("code", code)
                    .addValue("equipmentId", equipment.id())
                    .addValue("equipmentCode", equipment.code())
                    .addValue("pole", equipment.pole()),
                Long.class));
    MaintenancePlan created = findPlan(id).orElseThrow();
    audit("MaintenancePlan", id, "CREATE", null, created, actor);
    outbox("MaintenancePlan", id, "MaintenancePlan.CREATED.v1", planEvent(created, actor));
    return created;
  }

  @Override
  public MaintenancePlan updatePlan(
      MaintenancePlan existing, PlanDetails details, boolean active, String actor) {
    int count =
        jdbc.update(
            """
            UPDATE maintenance.plans_maintenance SET libelle=:label, frequence_jours=:frequency,
              derniere_date=:lastDate, prochaine_date=:nextDate, actif=:active,
              version=version+1, updated_at=now()
            WHERE id=:id AND version=:version AND actif
            """,
            planParams(details)
                .addValue("active", active)
                .addValue("id", existing.id())
                .addValue("version", existing.version()));
    if (count != 1) throw MaintenanceException.conflict("Modification concurrente. Rechargez.");
    MaintenancePlan updated = findPlan(existing.id()).orElseThrow();
    String action = active ? "UPDATE" : "ARCHIVE";
    audit("MaintenancePlan", updated.id(), action, existing, updated, actor);
    outbox(
        "MaintenancePlan",
        updated.id(),
        active ? "MaintenancePlan.UPDATED.v1" : "MaintenancePlan.DEACTIVATED.v1",
        planEvent(updated, actor));
    return updated;
  }

  @Override
  public List<MaintenancePlan> activePlansDueBy(LocalDate limit, int max) {
    return jdbc.query(
        """
        SELECT * FROM maintenance.plans_maintenance
        WHERE actif AND prochaine_date<=:limit ORDER BY prochaine_date, id LIMIT :max
        """,
        new MapSqlParameterSource("limit", limit).addValue("max", max),
        this::plan);
  }

  @Override
  public boolean recordDeadline(MaintenancePlan plan, MaintenancePlan.Deadline kind, String actor) {
    int inserted =
        jdbc.update(
            """
            INSERT INTO maintenance.plan_alertes(plan_id, echeance, nature)
            VALUES (:plan, :due, :kind) ON CONFLICT DO NOTHING
            """,
            new MapSqlParameterSource("plan", plan.id())
                .addValue("due", plan.details().nextDate())
                .addValue("kind", kind.name()));
    if (inserted == 0) return false;
    Map<String, Object> payload = planEvent(plan, actor);
    payload.put("deadline", kind.name());
    outbox("MaintenancePlan", plan.id(), "MaintenancePlan." + kind.name() + ".v1", payload);
    return true;
  }

  private Map<String, Object> planEvent(MaintenancePlan plan, String actor) {
    Map<String, Object> payload = envelope(UUID.randomUUID(), actor, plan.version());
    payload.put("planId", plan.id());
    payload.put("code", plan.code());
    payload.put("equipmentId", plan.equipmentId());
    payload.put("pole", plan.pole());
    payload.put("nextDate", plan.details().nextDate().toString());
    payload.put("active", plan.active());
    return payload;
  }

  private static MapSqlParameterSource planParams(PlanDetails details) {
    return new MapSqlParameterSource("label", details.label())
        .addValue("frequency", details.frequencyDays())
        .addValue("lastDate", details.lastDate(), Types.DATE)
        .addValue("nextDate", details.nextDate(), Types.DATE);
  }

  // ---------------------------------------------------------------- providers

  @Override
  public List<Provider> providers(int page, int size) {
    return jdbc.query(
        "SELECT * FROM maintenance.prestataires ORDER BY nom, id LIMIT :limit OFFSET :offset",
        new MapSqlParameterSource("limit", size).addValue("offset", (long) (page - 1) * size),
        this::provider);
  }

  @Override
  public Optional<Provider> findProvider(long id) {
    return jdbc
        .query(
            "SELECT * FROM maintenance.prestataires WHERE id=:id", Map.of("id", id), this::provider)
        .stream()
        .findFirst();
  }

  @Override
  public Provider createProvider(Provider provider, String actor) {
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO maintenance.prestataires(nom, contact, email, telephone, contrat_ref,
                  date_fin_contrat, actif)
                VALUES (:name, :contact, :email, :phone, :contractRef, :contractEnd, :active)
                RETURNING id
                """,
                new MapSqlParameterSource("name", provider.name())
                    .addValue("contact", provider.contact(), Types.VARCHAR)
                    .addValue("email", provider.email(), Types.VARCHAR)
                    .addValue("phone", provider.phone(), Types.VARCHAR)
                    .addValue("contractRef", provider.contractRef(), Types.VARCHAR)
                    .addValue("contractEnd", provider.contractEnd(), Types.DATE)
                    .addValue("active", provider.active()),
                Long.class));
    Provider created = findProvider(id).orElseThrow();
    audit("Provider", id, "CREATE", null, created, actor);
    return created;
  }

  // ---------------------------------------------------------------- shared helpers

  private long nextSequence(String prefix) {
    return Objects.requireNonNull(
        jdbc.queryForObject(
            """
            INSERT INTO maintenance.code_sequences(prefixe, dernier_numero) VALUES (:prefix, 1)
            ON CONFLICT (prefixe)
            DO UPDATE SET dernier_numero=maintenance.code_sequences.dernier_numero+1
            RETURNING dernier_numero
            """,
            Map.of("prefix", prefix),
            Long.class));
  }

  private <T> MaintenancePage<T> page(
      String table,
      String filter,
      String order,
      MapSqlParameterSource params,
      int requestedPage,
      int size,
      org.springframework.jdbc.core.RowMapper<T> mapper) {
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
    return new MaintenancePage<>(items, total, page, size);
  }

  private static MapSqlParameterSource scope(MaintenanceActor actor) {
    return new MapSqlParameterSource("global", actor.globalRead())
        .addValue("scopes", actor.poles().isEmpty() ? List.of("__NONE__") : actor.poles());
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
    outbox((UUID) payload.get("id"), aggregate, id, type, payload);
  }

  private void outbox(
      UUID eventId, String aggregate, long id, String type, Map<String, Object> payload) {
    jdbc.update(
        """
        INSERT INTO maintenance.outbox_events(id, aggregate_type, aggregate_id, event_type, payload)
        VALUES (:id, :aggregate, :aggregateId, :type, CAST(:payload AS jsonb))
        """,
        new MapSqlParameterSource("id", eventId)
            .addValue("aggregate", aggregate)
            .addValue("aggregateId", id)
            .addValue("type", type)
            .addValue("payload", json.writeValueAsString(payload)));
  }

  private void audit(
      String entity, long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        """
        INSERT INTO maintenance.audit_entries(entity_type, entity_id, action, actor,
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

  private Intervention intervention(ResultSet rs, int row) throws SQLException {
    return new Intervention(
        rs.getLong("id"),
        rs.getString("code"),
        rs.getLong("equipement_id"),
        rs.getString("equipement_code"),
        rs.getString("pole_code"),
        nullableLong(rs, "plan_id"),
        InterventionType.valueOf(rs.getString("type")),
        Criticality.valueOf(rs.getString("criticite")),
        InterventionStatus.valueOf(rs.getString("statut")),
        instant(rs, "date_panne"),
        rs.getString("description"),
        rs.getString("declarant"),
        rs.getString("technicien"),
        rs.getString("valideur"),
        rs.getString("resolu_par"),
        nullableLong(rs, "prestataire_id"),
        rs.getString("action_realisee"),
        rs.getBigDecimal("cout_dh"),
        rs.getBigDecimal("duree_arret_heures"),
        instant(rs, "date_debut"),
        instant(rs, "date_fin"),
        instant(rs, "date_remise_service"),
        rs.getLong("version"),
        instant(rs, "created_at"),
        instant(rs, "updated_at"));
  }

  private MaintenancePlan plan(ResultSet rs, int row) throws SQLException {
    return new MaintenancePlan(
        rs.getLong("id"),
        rs.getString("code"),
        rs.getLong("equipement_id"),
        rs.getString("equipement_code"),
        rs.getString("pole_code"),
        new PlanDetails(
            rs.getString("libelle"),
            rs.getInt("frequence_jours"),
            rs.getObject("derniere_date", LocalDate.class),
            rs.getObject("prochaine_date", LocalDate.class)),
        rs.getBoolean("actif"),
        rs.getLong("version"),
        instant(rs, "created_at"),
        instant(rs, "updated_at"));
  }

  private Provider provider(ResultSet rs, int row) throws SQLException {
    return new Provider(
        rs.getLong("id"),
        rs.getString("nom"),
        rs.getString("contact"),
        rs.getString("email"),
        rs.getString("telephone"),
        rs.getString("contrat_ref"),
        rs.getObject("date_fin_contrat", LocalDate.class),
        rs.getBoolean("actif"));
  }
}
