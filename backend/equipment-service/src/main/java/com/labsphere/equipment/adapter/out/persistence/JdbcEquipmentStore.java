package com.labsphere.equipment.adapter.out.persistence;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.application.EquipmentPage;
import com.labsphere.equipment.application.EquipmentSearch;
import com.labsphere.equipment.application.EquipmentStore;
import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentException;
import com.labsphere.equipment.domain.EquipmentStatus;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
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
public class JdbcEquipmentStore implements EquipmentStore {
  private static final String SELECT =
      """
      SELECT e.*, p.code AS pole_code, t.code AS type_code
      FROM equipment.equipements e
      JOIN equipment.poles p ON p.id=e.pole_id
      JOIN equipment.types_equipements t ON t.id=e.type_id
      """;
  private static final String FILTER =
      """
      WHERE e.archive=:archived AND (:global OR p.code IN (:scopes))
      AND (:pole IS NULL OR p.code=:pole) AND (:type IS NULL OR t.code=:type)
      AND (:status IS NULL OR e.etat=:status)
      AND e.search_text LIKE :query ESCAPE '!'
      """;
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification =
          "Spring-managed collaborators are intentionally shared; this adapter never reconfigures or exposes them.")
  public JdbcEquipmentStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  @Override
  public Optional<Equipment> find(long id) {
    return jdbc.query(SELECT + " WHERE e.id=:id", Map.of("id", id), this::map).stream().findFirst();
  }

  @Override
  public EquipmentPage<Equipment> search(EquipmentSearch search, EquipmentActor actor) {
    String literal =
        EquipmentSearch.normalize(search.q())
            .replace("!", "!!")
            .replace("%", "!%")
            .replace("_", "!_");
    var params =
        new MapSqlParameterSource()
            .addValue("archived", search.archived())
            .addValue("global", actor.globalRead())
            .addValue("scopes", actor.poles().isEmpty() ? List.of("__NONE__") : actor.poles())
            .addValue("pole", search.pole(), java.sql.Types.VARCHAR)
            .addValue("type", search.type(), java.sql.Types.VARCHAR)
            .addValue(
                "status",
                search.status() == null ? null : search.status().name(),
                java.sql.Types.VARCHAR)
            .addValue("query", "%" + literal + "%");
    long total =
        Objects.requireNonNull(
            jdbc.queryForObject(
                "SELECT count(*) FROM (" + SELECT + FILTER + ") matches", params, Long.class));
    int page =
        (int) Math.min(search.page(), Math.max(1, (total + search.size() - 1) / search.size()));
    params.addValue("limit", search.size()).addValue("offset", (long) (page - 1) * search.size());
    List<Equipment> items =
        jdbc.query(
            SELECT + FILTER + " ORDER BY e.id LIMIT :limit OFFSET :offset", params, this::map);
    return new EquipmentPage<>(items, total, page, search.size());
  }

  @Override
  public Equipment create(EquipmentDetails details, UUID requestKey, String actor) {
    var request =
        new MapSqlParameterSource("actor", actor)
            .addValue("key", requestKey)
            .addValue("request", json.writeValueAsString(details));
    // Serialize retries for the same actor/key, including concurrent first requests.
    jdbc.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(:lock, 0))",
        Map.of("lock", actor + ":" + requestKey),
        rs -> {});
    var replay =
        jdbc.query(
            """
        SELECT request_value = CAST(:request AS jsonb) AS matches, response_value::text
        FROM equipment.creation_requests WHERE actor=:actor AND request_key=:key
        """,
            request,
            (rs, row) -> {
              if (!rs.getBoolean("matches"))
                throw conflict("Clé d’idempotence déjà utilisée pour une autre demande.");
              return json.readValue(rs.getString("response_value"), Equipment.class);
            });
    if (!replay.isEmpty()) return replay.getFirst();
    long poleId = referenceId(Catalog.POLES, details.pole());
    long typeId = referenceId(Catalog.TYPES, details.type());
    String prefix = "CAC-" + details.pole() + "-" + details.type() + "-";
    long sequence =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
        INSERT INTO equipment.code_sequences(prefixe, dernier_numero) VALUES (:prefix, 1)
        ON CONFLICT (prefixe) DO UPDATE SET dernier_numero=equipment.code_sequences.dernier_numero+1
        RETURNING dernier_numero
        """,
                Map.of("prefix", prefix),
                Long.class));
    String code = prefix + String.format(Locale.ROOT, "%03d", sequence);
    var params =
        parameters(details)
            .addValue("code", code)
            .addValue("poleId", poleId)
            .addValue("typeId", typeId)
            .addValue("search", EquipmentSearch.normalize(code + " " + details.name()));
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
        INSERT INTO equipment.equipements(code_interne, nom, pole_id, type_id, etat,
          fabricant, modele, numero_serie, date_acquisition, date_mise_en_service, fin_garantie,
          prix_dh, localisation, fournisseur, responsable_scientifique, technicien_responsable, search_text)
        VALUES (:code, :name, :poleId, :typeId, :status, :manufacturer, :model, :serialNumber,
          :acquisitionDate, :commissionedOn, :warrantyUntil, :price, :location, :supplier,
          :scientificOwner, :technicalOwner, :search) RETURNING id
        """,
                params,
                Long.class));
    Equipment created = find(id).orElseThrow();
    recordMutation("CREATE", null, created, actor);
    jdbc.update(
        """
        INSERT INTO equipment.creation_requests(actor, request_key, request_value, response_value)
        VALUES (:actor, :key, CAST(:request AS jsonb), CAST(:response AS jsonb))
        """,
        request.addValue("response", json.writeValueAsString(created)));
    return created;
  }

  @Override
  public Equipment update(Equipment existing, EquipmentDetails details, String actor) {
    var params =
        parameters(details)
            .addValue("id", existing.id())
            .addValue("version", existing.version())
            .addValue("search", EquipmentSearch.normalize(existing.code() + " " + details.name()));
    int count =
        jdbc.update(
            """
        UPDATE equipment.equipements SET nom=:name, etat=:status, fabricant=:manufacturer,
          modele=:model, numero_serie=:serialNumber, date_acquisition=:acquisitionDate,
          date_mise_en_service=:commissionedOn, fin_garantie=:warrantyUntil, prix_dh=:price,
          localisation=:location, fournisseur=:supplier, responsable_scientifique=:scientificOwner,
          technicien_responsable=:technicalOwner, search_text=:search, version=version+1, updated_at=now()
        WHERE id=:id AND version=:version AND NOT archive
        """,
            params);
    requireChanged(count);
    Equipment updated = find(existing.id()).orElseThrow();
    recordMutation("UPDATE", existing, updated, actor);
    return updated;
  }

  @Override
  public void archive(Equipment existing, String actor) {
    int count =
        jdbc.update(
            """
        UPDATE equipment.equipements SET archive=true, version=version+1, updated_at=now()
        WHERE id=:id AND version=:version AND NOT archive
        """,
            Map.of("id", existing.id(), "version", existing.version()));
    requireChanged(count);
    recordMutation("ARCHIVE", existing, find(existing.id()).orElseThrow(), actor);
  }

  @Override
  public List<Reference> references(Catalog catalog, EquipmentActor actor, int page, int size) {
    var params =
        new MapSqlParameterSource("limit", size)
            .addValue("offset", (long) (page - 1) * size)
            .addValue("global", actor.globalRead())
            .addValue("scopes", actor.poles().isEmpty() ? List.of("__NONE__") : actor.poles());
    if (catalog == Catalog.POLES) {
      return jdbc.query(
          """
          SELECT id, code, nom FROM equipment.poles WHERE :global OR code IN (:scopes) ORDER BY code LIMIT :limit OFFSET :offset
          """,
          params,
          (rs, row) -> new Reference(rs.getLong("id"), rs.getString("code"), rs.getString("nom")));
    }
    return jdbc.query(
        "SELECT id, code, nom FROM equipment.types_equipements ORDER BY code LIMIT :limit OFFSET :offset",
        params,
        (rs, row) -> new Reference(rs.getLong("id"), rs.getString("code"), rs.getString("nom")));
  }

  @Override
  public Reference addReference(Catalog catalog, String code, String name, String actor) {
    String sql =
        catalog == Catalog.POLES
            ? "INSERT INTO equipment.poles(code, nom) VALUES (:code, :name) RETURNING id"
            : "INSERT INTO equipment.types_equipements(code, nom) VALUES (:code, :name) RETURNING id";
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(sql, Map.of("code", code, "name", name), Long.class));
    Reference reference = new Reference(id, code, name);
    audit(catalog.name(), id, "CREATE", null, reference, actor);
    return reference;
  }

  private long referenceId(Catalog catalog, String code) {
    String sql =
        catalog == Catalog.POLES
            ? "SELECT id FROM equipment.poles WHERE code=:code"
            : "SELECT id FROM equipment.types_equipements WHERE code=:code";
    return jdbc.query(sql, Map.of("code", code), (rs, row) -> rs.getLong(1)).stream()
        .findFirst()
        .orElseThrow(
            () ->
                new EquipmentException(
                    EquipmentException.Kind.INVALID_INPUT, "Pôle ou type inconnu."));
  }

  private void recordMutation(String action, Equipment before, Equipment after, String actor) {
    audit("Equipment", after.id(), action, before, after, actor);
    UUID eventId = UUID.randomUUID();
    var payload =
        Map.of(
            "id",
            eventId,
            "schemaVersion",
            1,
            "producer",
            "equipment-service",
            "actor",
            actor,
            "aggregateVersion",
            after.version(),
            "equipmentId",
            after.id(),
            "code",
            after.code(),
            "status",
            after.details().status(),
            "occurredAt",
            after.updatedAt());
    jdbc.update(
        """
        INSERT INTO equipment.outbox_events(id, aggregate_type, aggregate_id, event_type, payload)
        VALUES (:id, 'Equipment', :aggregate, :type, CAST(:payload AS jsonb))
        """,
        Map.of(
            "id",
            eventId,
            "aggregate",
            after.id(),
            "type",
            "Equipment." + action + ".v1",
            "payload",
            json.writeValueAsString(payload)));
  }

  private void audit(
      String entity, long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        """
        INSERT INTO equipment.audit_entries(entity_type, entity_id, action, actor, before_value, after_value)
        VALUES (:entity, :id, :action, :actor, CAST(:before AS jsonb), CAST(:after AS jsonb))
        """,
        new MapSqlParameterSource("entity", entity)
            .addValue("id", id)
            .addValue("action", action)
            .addValue("actor", actor)
            .addValue("before", before == null ? null : json.writeValueAsString(before))
            .addValue("after", json.writeValueAsString(after)));
  }

  private static void requireChanged(int count) {
    if (count != 1) throw conflict("Modification concurrente. Rechargez la fiche.");
  }

  private static EquipmentException conflict(String message) {
    return new EquipmentException(EquipmentException.Kind.CONFLICT, message);
  }

  private MapSqlParameterSource parameters(EquipmentDetails d) {
    return new MapSqlParameterSource("name", d.name())
        .addValue("status", d.status().name())
        .addValue("manufacturer", d.manufacturer())
        .addValue("model", d.model())
        .addValue("serialNumber", d.serialNumber())
        .addValue("acquisitionDate", d.acquisitionDate())
        .addValue("commissionedOn", d.commissionedOn())
        .addValue("warrantyUntil", d.warrantyUntil())
        .addValue("price", d.purchasePrice())
        .addValue("location", d.location())
        .addValue("supplier", d.supplier())
        .addValue("scientificOwner", d.scientificOwner())
        .addValue("technicalOwner", d.technicalOwner());
  }

  private Equipment map(ResultSet rs, int row) throws SQLException {
    var details =
        new EquipmentDetails(
            rs.getString("nom"),
            rs.getString("pole_code"),
            rs.getString("type_code"),
            EquipmentStatus.valueOf(rs.getString("etat")),
            rs.getString("fabricant"),
            rs.getString("modele"),
            rs.getString("numero_serie"),
            rs.getObject("date_acquisition", LocalDate.class),
            rs.getObject("date_mise_en_service", LocalDate.class),
            rs.getObject("fin_garantie", LocalDate.class),
            rs.getBigDecimal("prix_dh"),
            rs.getString("localisation"),
            rs.getString("fournisseur"),
            rs.getString("responsable_scientifique"),
            rs.getString("technicien_responsable"));
    return new Equipment(
        rs.getLong("id"),
        rs.getString("code_interne"),
        details,
        rs.getBoolean("archive"),
        rs.getLong("version"),
        rs.getTimestamp("created_at").toInstant(),
        rs.getTimestamp("updated_at").toInstant());
  }
}
