package com.labsphere.document.adapter.out.persistence;

import com.labsphere.document.application.DocumentActor;
import com.labsphere.document.domain.DocumentEntry;
import com.labsphere.document.domain.DocumentFile;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

@Repository
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class JdbcDocumentStore {
  public record StoredVersion(
      int version,
      String storageKey,
      String name,
      String contentType,
      long size,
      String sha256,
      String uploadedBy,
      java.time.Instant createdAt) {}

  private static final String SELECT =
      """
      SELECT d.*,v.content_type,v.size_bytes,v.sha256
      FROM document.documents d JOIN document.versions v ON v.document_id=d.id AND v.version=d.current_version
      """;
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;

  public JdbcDocumentStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  public void lockKey(UUID key) {
    jdbc.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(:key,0))",
        Map.of("key", key.toString()),
        rs -> {});
  }

  public Optional<DocumentEntry> find(long id, boolean lock) {
    return jdbc
        .query(
            SELECT + " WHERE d.id=:id" + (lock ? " FOR UPDATE OF d" : ""),
            Map.of("id", id),
            this::entry)
        .stream()
        .findFirst();
  }

  public Optional<Long> replay(UUID key, String fingerprint) {
    var rows =
        jdbc.queryForList(
            "SELECT id,request_hash FROM document.documents WHERE idempotency_key=:key",
            Map.of("key", key));
    if (rows.isEmpty()) return Optional.empty();
    if (!fingerprint.equals(rows.getFirst().get("request_hash")))
      throw new com.labsphere.document.domain.DocumentException(
          com.labsphere.document.domain.DocumentException.Kind.CONFLICT,
          "Clé déjà utilisée pour un autre fichier.");
    return Optional.of(((Number) rows.getFirst().get("id")).longValue());
  }

  public long create(
      DocumentFile file,
      String category,
      String pole,
      Long equipmentId,
      DocumentActor actor,
      UUID key,
      String fingerprint) {
    Long id =
        jdbc.queryForObject(
            """
      INSERT INTO document.documents(name,category,pole_code,equipment_id,created_by,idempotency_key,request_hash)
      VALUES(:name,:category,:pole,:equipment,:actor,:key,:fingerprint) RETURNING id
      """,
            new MapSqlParameterSource()
                .addValue("name", file.name())
                .addValue("category", category)
                .addValue("pole", pole)
                .addValue("equipment", equipmentId, java.sql.Types.BIGINT)
                .addValue("actor", actor.subject())
                .addValue("key", key)
                .addValue("fingerprint", fingerprint),
            Long.class);
    return Objects.requireNonNull(id, "INSERT ... RETURNING id returned no row");
  }

  public void addVersion(long id, int version, String key, DocumentFile file, String actor) {
    jdbc.update(
        """
      INSERT INTO document.versions(document_id,version,storage_key,content_type,size_bytes,sha256,filename,uploaded_by)
      VALUES(:id,:version,:key,:mime,:size,:hash,:name,:actor)
      """,
        Map.of(
            "id",
            id,
            "version",
            version,
            "key",
            UUID.fromString(key),
            "mime",
            file.contentType(),
            "size",
            file.bytes().length,
            "hash",
            file.sha256(),
            "name",
            file.name(),
            "actor",
            actor));
  }

  public void advance(long id, DocumentFile file) {
    jdbc.update(
        "UPDATE document.documents SET current_version=current_version+1,revision=revision+1,name=:name,updated_at=now() WHERE id=:id",
        Map.of("id", id, "name", file.name()));
  }

  public void archive(long id) {
    jdbc.update(
        "UPDATE document.documents SET archived=true,revision=revision+1,updated_at=now() WHERE id=:id",
        Map.of("id", id));
  }

  public List<StoredVersion> versions(long id) {
    return jdbc.query(
        "SELECT * FROM document.versions WHERE document_id=:id ORDER BY version DESC",
        Map.of("id", id),
        (rs, n) ->
            new StoredVersion(
                rs.getInt("version"),
                rs.getString("storage_key"),
                rs.getString("filename"),
                rs.getString("content_type"),
                rs.getLong("size_bytes"),
                rs.getString("sha256"),
                rs.getString("uploaded_by"),
                rs.getTimestamp("created_at").toInstant()));
  }

  public record Page(List<DocumentEntry> items, long total, int page, int size) {
    public Page {
      items = List.copyOf(items);
    }
  }

  public Page search(
      String q,
      String category,
      Long equipmentId,
      boolean archived,
      int page,
      int size,
      DocumentActor actor) {
    String where =
        " WHERE (:global OR d.pole_code IN (:poles)) AND d.archived=:archived AND (:category='' OR d.category=:category) AND (:equipment IS NULL OR d.equipment_id=:equipment) AND d.name ILIKE :query";
    var params =
        new MapSqlParameterSource()
            .addValue("global", actor.globalRead())
            .addValue("poles", actor.poles().isEmpty() ? List.of("") : actor.poles())
            .addValue("archived", archived)
            .addValue("category", category)
            .addValue("equipment", equipmentId, java.sql.Types.BIGINT)
            .addValue("query", "%" + q + "%")
            .addValue("size", size)
            .addValue("offset", (page - 1) * size);
    long count =
        Objects.requireNonNullElse(
            jdbc.queryForObject(
                "SELECT count(*) FROM document.documents d" + where, params, Long.class),
            0L);
    return new Page(
        jdbc.query(
            SELECT + where + " ORDER BY d.id DESC LIMIT :size OFFSET :offset", params, this::entry),
        count,
        page,
        size);
  }

  public void audit(long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        "INSERT INTO document.audit_entries(entity_id,action,before_data,after_data,actor) VALUES(:id,:action,CAST(:before AS jsonb),CAST(:after AS jsonb),:actor)",
        new MapSqlParameterSource()
            .addValue("id", id)
            .addValue("action", action)
            .addValue("before", before == null ? null : json.writeValueAsString(before))
            .addValue("after", after == null ? null : json.writeValueAsString(after))
            .addValue("actor", actor));
  }

  private DocumentEntry entry(ResultSet rs, int row) throws SQLException {
    return new DocumentEntry(
        rs.getLong("id"),
        rs.getString("name"),
        rs.getString("category"),
        rs.getString("pole_code"),
        rs.getObject("equipment_id", Long.class),
        rs.getBoolean("archived"),
        rs.getInt("current_version"),
        rs.getLong("revision"),
        rs.getString("content_type"),
        rs.getLong("size_bytes"),
        rs.getString("sha256"),
        rs.getString("created_by"),
        rs.getTimestamp("created_at").toInstant(),
        rs.getTimestamp("updated_at").toInstant());
  }
}
