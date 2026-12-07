package com.labsphere.notification.adapter.in.web;

import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/** Read-only access to this service's immutable audit; no cross-schema query or mutation route. */
@RestController
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class AuditController {
  public record Entry(
      long id,
      String service,
      String entityType,
      long entityId,
      String action,
      String actor,
      Instant occurredAt,
      Object before,
      Object after) {}

  public record Page(List<Entry> items, long total, int page, int size, long snapshot) {
    public Page {
      items = List.copyOf(items);
    }
  }

  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;

  public AuditController(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  @GetMapping("/api/v1/audit/notification")
  @PreAuthorize("hasAnyRole('DIRECTEUR','QUALITE')")
  @Transactional(readOnly = true)
  public Page search(
      @RequestParam(defaultValue = "") String actor,
      @RequestParam(defaultValue = "") String action,
      @RequestParam(required = false) Long entityId,
      @RequestParam(required = false) Instant from,
      @RequestParam(required = false) Instant until,
      @RequestParam(required = false) Long snapshot,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size) {
    if (page < 1
        || page > 1000000
        || size < 1
        || size > 100
        || actor.length() > 255
        || action.length() > 40
        || (snapshot != null && snapshot < 0)
        || (from != null && until != null && from.isAfter(until)))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid audit filters");
    long cutoff =
        snapshot == null
            ? Objects.requireNonNullElse(
                jdbc.queryForObject(
                    "SELECT coalesce(max(id),0) FROM notification.audit_entries",
                    new MapSqlParameterSource(),
                    Long.class),
                0L)
            : snapshot;
    var params =
        new MapSqlParameterSource()
            .addValue("snapshot", cutoff)
            .addValue("actor", actor)
            .addValue("action", action)
            .addValue("size", size)
            .addValue("offset", (page - 1) * size);
    String where =
        " WHERE id<=:snapshot AND (:actor='' OR actor=:actor) AND (:action='' OR action=:action)";
    if (entityId != null) {
      where += " AND entity_id=:entity";
      params.addValue("entity", entityId);
    }
    if (from != null) {
      where += " AND created_at>=:from";
      params.addValue("from", Timestamp.from(from));
    }
    if (until != null) {
      where += " AND created_at<=:until";
      params.addValue("until", Timestamp.from(until));
    }
    long total =
        Objects.requireNonNullElse(
            jdbc.queryForObject(
                "SELECT count(*) FROM notification.audit_entries" + where, params, Long.class),
            0L);
    var entries =
        jdbc.query(
            "SELECT id,entity_type,entity_id,action,actor,created_at,before_value::text,after_value::text FROM notification.audit_entries"
                + where
                + " ORDER BY id DESC LIMIT :size OFFSET :offset",
            params,
            (rs, n) ->
                new Entry(
                    rs.getLong(1),
                    "notification",
                    rs.getString(2),
                    rs.getLong(3),
                    rs.getString(4),
                    rs.getString(5),
                    rs.getTimestamp(6).toInstant(),
                    rs.getString(7) == null ? null : json.readTree(rs.getString(7)),
                    rs.getString(8) == null ? null : json.readTree(rs.getString(8))));
    return new Page(entries, total, page, size, cutoff);
  }
}
