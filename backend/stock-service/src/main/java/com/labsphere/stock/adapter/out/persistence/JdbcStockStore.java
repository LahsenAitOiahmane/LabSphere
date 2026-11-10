package com.labsphere.stock.adapter.out.persistence;

import com.labsphere.stock.application.StockPage;
import com.labsphere.stock.application.StockStore;
import com.labsphere.stock.domain.Lot;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.Product;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.StockException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.text.Normalizer;
import java.time.Instant;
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
public class JdbcStockStore implements StockStore {
  private static final String PRODUCT =
      """
      SELECT p.*, c.formule, c.numero_cas, c.pictogrammes_danger, c.classe_stockage,
        c.incompatibilites, c.fds_document_id, (c.produit_id IS NOT NULL) AS has_chemical
      FROM stock.produits_stock p LEFT JOIN stock.produits_chimiques c ON c.produit_id=p.id
      """;
  private static final String PRODUCT_FILTER =
      """
       WHERE p.actif AND (:type IS NULL OR p.type=:type)
       AND (NOT :below OR p.stock_actuel<=p.stock_min)
       AND p.search_text LIKE :q ESCAPE '!'
      """;
  private static final String FEFO = "date_peremption NULLS LAST, date_reception, id";
  private final NamedParameterJdbcTemplate jdbc;
  private final ObjectMapper json;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public JdbcStockStore(NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  // ---------------------------------------------------------------- products

  @Override
  public Optional<Product> findProduct(long id) {
    return jdbc.query(PRODUCT + " WHERE p.id=:id", Map.of("id", id), this::product).stream()
        .findFirst();
  }

  @Override
  public StockPage<Product> searchProducts(ProductSearch search) {
    String literal = normalize(search.q()).replace("!", "!!").replace("%", "!%").replace("_", "!_");
    var params =
        new MapSqlParameterSource("below", search.belowMinimum())
            .addValue("q", "%" + literal + "%")
            .addValue("type", search.type() == null ? null : search.type().name(), Types.VARCHAR);
    long total =
        Objects.requireNonNull(
            jdbc.queryForObject(
                "SELECT count(*) FROM stock.produits_stock p" + PRODUCT_FILTER,
                params,
                Long.class));
    int size = search.size();
    int page = (int) Math.min(search.page(), Math.max(1, (total + size - 1) / size));
    params.addValue("limit", size).addValue("offset", (long) (page - 1) * size);
    List<Product> items =
        jdbc.query(
            PRODUCT + PRODUCT_FILTER + " ORDER BY p.reference, p.id LIMIT :limit OFFSET :offset",
            params,
            this::product);
    return new StockPage<>(items, total, page, size);
  }

  @Override
  public Product createProduct(ProductDetails details, String actor) {
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO stock.produits_stock(reference, nom, type, unite, reference_fabricant,
                  stock_min, emplacement, search_text)
                VALUES (:reference, :name, :type, :unit, :manufacturerReference, :minimum,
                  :location, :search)
                RETURNING id
                """,
                productParams(details),
                Long.class));
    saveChemical(id, details.chemical());
    Product created = findProduct(id).orElseThrow();
    audit("Product", id, "CREATE", null, created, actor);
    return created;
  }

  @Override
  public Product updateProduct(
      Product existing, ProductDetails details, boolean active, String actor) {
    int count =
        jdbc.update(
            """
            UPDATE stock.produits_stock SET reference=:reference, nom=:name, unite=:unit,
              reference_fabricant=:manufacturerReference, stock_min=:minimum,
              emplacement=:location, search_text=:search, actif=:active, version=version+1,
              updated_at=now()
            WHERE id=:id AND version=:version AND actif
            """,
            productParams(details)
                .addValue("active", active)
                .addValue("id", existing.id())
                .addValue("version", existing.version()));
    if (count != 1) throw StockException.conflict("Modification concurrente. Rechargez.");
    jdbc.update(
        "DELETE FROM stock.produits_chimiques WHERE produit_id=:id", Map.of("id", existing.id()));
    saveChemical(existing.id(), details.chemical());
    Product updated = findProduct(existing.id()).orElseThrow();
    audit("Product", updated.id(), active ? "UPDATE" : "ARCHIVE", existing, updated, actor);
    return updated;
  }

  @Override
  public Optional<Product> lockProduct(long id) {
    var locked =
        jdbc.query(
            "SELECT id FROM stock.produits_stock WHERE id=:id FOR UPDATE",
            Map.of("id", id),
            (rs, row) -> rs.getLong(1));
    return locked.isEmpty() ? Optional.empty() : findProduct(id);
  }

  @Override
  public void setBalance(long productId, BigDecimal balance) {
    jdbc.update(
        "UPDATE stock.produits_stock SET stock_actuel=:balance, updated_at=now() WHERE id=:id",
        new MapSqlParameterSource("balance", balance).addValue("id", productId));
  }

  private void saveChemical(long productId, ProductDetails.Chemical chemical) {
    if (chemical == null) return;
    jdbc.update(
        """
        INSERT INTO stock.produits_chimiques(produit_id, formule, numero_cas,
          pictogrammes_danger, classe_stockage, incompatibilites, fds_document_id)
        VALUES (:id, :formula, :cas, :pictograms, :storageClass, :incompatibilities, :sds)
        """,
        new MapSqlParameterSource("id", productId)
            .addValue("formula", chemical.formula(), Types.VARCHAR)
            .addValue("cas", chemical.casNumber(), Types.VARCHAR)
            .addValue("pictograms", chemical.hazardPictograms(), Types.VARCHAR)
            .addValue("storageClass", chemical.storageClass(), Types.VARCHAR)
            .addValue("incompatibilities", chemical.incompatibilities(), Types.VARCHAR)
            .addValue("sds", chemical.safetyDataSheetId(), Types.BIGINT));
  }

  private static MapSqlParameterSource productParams(ProductDetails d) {
    return new MapSqlParameterSource("reference", d.reference())
        .addValue("name", d.name())
        .addValue("type", d.type().name())
        .addValue("unit", d.unit())
        .addValue("manufacturerReference", d.manufacturerReference(), Types.VARCHAR)
        .addValue("minimum", d.minimumStock())
        .addValue("location", d.location(), Types.VARCHAR)
        .addValue("search", normalize(d.reference() + " " + d.name()));
  }

  /** Accent- and case-insensitive search key, independent of the database locale. */
  static String normalize(String value) {
    return Normalizer.normalize(value, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .toLowerCase(Locale.ROOT);
  }

  // ---------------------------------------------------------------- lots and ledger

  @Override
  public List<Lot> lots(long productId) {
    return jdbc.query(
        "SELECT * FROM stock.lots_stock WHERE produit_id=:id ORDER BY " + FEFO,
        Map.of("id", productId),
        this::lot);
  }

  @Override
  public List<Lot> lockAvailableLots(long productId) {
    return jdbc.query(
        "SELECT * FROM stock.lots_stock WHERE produit_id=:id AND quantite_disponible>0 ORDER BY "
            + FEFO
            + " FOR UPDATE",
        Map.of("id", productId),
        this::lot);
  }

  @Override
  public Optional<Lot> lockLot(long lotId) {
    return jdbc
        .query(
            "SELECT * FROM stock.lots_stock WHERE id=:id FOR UPDATE",
            Map.of("id", lotId),
            this::lot)
        .stream()
        .findFirst();
  }

  @Override
  public Lot insertLot(long productId, Lot.Receipt receipt) {
    long id =
        Objects.requireNonNull(
            jdbc.queryForObject(
                """
                INSERT INTO stock.lots_stock(produit_id, numero_lot, date_reception,
                  date_peremption, quantite_initiale, quantite_disponible, emplacement)
                VALUES (:product, :lot, :received, :expires, :quantity, :quantity, :location)
                RETURNING id
                """,
                new MapSqlParameterSource("product", productId)
                    .addValue("lot", receipt.lotNumber())
                    .addValue("received", receipt.receivedOn())
                    .addValue("expires", receipt.expiresOn(), Types.DATE)
                    .addValue("quantity", receipt.quantity())
                    .addValue("location", receipt.location(), Types.VARCHAR),
                Long.class));
    return jdbc.query("SELECT * FROM stock.lots_stock WHERE id=:id", Map.of("id", id), this::lot)
        .getFirst();
  }

  @Override
  public void setLotAvailable(long lotId, BigDecimal available) {
    jdbc.update(
        "UPDATE stock.lots_stock SET quantite_disponible=:available WHERE id=:id",
        new MapSqlParameterSource("available", available).addValue("id", lotId));
  }

  @Override
  public Movement insertMovement(NewMovement m) {
    return jdbc.queryForObject(
        """
        INSERT INTO stock.mouvements_stock(produit_id, lot_id, type, quantite, solde_apres, motif,
          intervention_id, utilisateur)
        VALUES (:product, :lot, :type, :quantity, :balance, :reason, :intervention, :actor)
        RETURNING *
        """,
        new MapSqlParameterSource("product", m.productId())
            .addValue("lot", m.lotId())
            .addValue("type", m.type().name())
            .addValue("quantity", m.quantity())
            .addValue("balance", m.balanceAfter())
            .addValue("reason", m.reason(), Types.VARCHAR)
            .addValue("intervention", m.interventionId(), Types.BIGINT)
            .addValue("actor", m.actor()),
        this::movement);
  }

  @Override
  public StockPage<Movement> movements(long productId, int page, int size) {
    long total =
        Objects.requireNonNull(
            jdbc.queryForObject(
                "SELECT count(*) FROM stock.mouvements_stock WHERE produit_id=:id",
                Map.of("id", productId),
                Long.class));
    int current = (int) Math.min(page, Math.max(1, (total + size - 1) / size));
    List<Movement> items =
        jdbc.query(
            """
            SELECT * FROM stock.mouvements_stock WHERE produit_id=:id
            ORDER BY id DESC LIMIT :limit OFFSET :offset
            """,
            new MapSqlParameterSource("id", productId)
                .addValue("limit", size)
                .addValue("offset", (long) (current - 1) * size),
            this::movement);
    return new StockPage<>(items, total, current, size);
  }

  @Override
  public List<Lot> lotsExpiringBy(LocalDate limit, int max) {
    return jdbc.query(
        """
        SELECT l.* FROM stock.lots_stock l JOIN stock.produits_stock p ON p.id=l.produit_id
        WHERE p.actif AND l.quantite_disponible>0 AND l.date_peremption<=:limit
        ORDER BY l.date_peremption, l.id LIMIT :max
        """,
        new MapSqlParameterSource("limit", limit).addValue("max", max),
        this::lot);
  }

  @Override
  public boolean recordExpiry(Lot lot, Lot.Expiry kind) {
    return jdbc.update(
            """
            INSERT INTO stock.lot_alertes(lot_id, echeance, nature) VALUES (:lot, :due, :kind)
            ON CONFLICT DO NOTHING
            """,
            new MapSqlParameterSource("lot", lot.id())
                .addValue("due", lot.expiresOn())
                .addValue("kind", kind.name()))
        == 1;
  }

  // ---------------------------------------------------------------- idempotency

  @Override
  public void lockKey(String key) {
    jdbc.query(
        "SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))", Map.of("key", key), rs -> {});
  }

  @Override
  public Optional<String> replayCommand(String actor, UUID key, String request) {
    return jdbc
        .query(
            """
            SELECT request_value = CAST(:request AS jsonb) AS matches, response_value::text
            FROM stock.command_requests WHERE actor=:actor AND request_key=:key
            """,
            new MapSqlParameterSource("actor", actor)
                .addValue("key", key)
                .addValue("request", request),
            (rs, row) -> {
              if (!rs.getBoolean("matches"))
                throw StockException.conflict(
                    "Clé d’idempotence déjà utilisée pour une autre demande.");
              return rs.getString("response_value");
            })
        .stream()
        .findFirst();
  }

  @Override
  public void rememberCommand(String actor, UUID key, String request, String response) {
    jdbc.update(
        """
        INSERT INTO stock.command_requests(actor, request_key, request_value, response_value)
        VALUES (:actor, :key, CAST(:request AS jsonb), CAST(:response AS jsonb))
        """,
        new MapSqlParameterSource("actor", actor)
            .addValue("key", key)
            .addValue("request", request)
            .addValue("response", response));
  }

  @Override
  public Optional<String> processedEvent(UUID eventId) {
    return jdbc
        .query(
            "SELECT result_value::text FROM stock.evenements_traites WHERE event_id=:id",
            Map.of("id", eventId),
            (rs, row) -> rs.getString(1))
        .stream()
        .findFirst();
  }

  @Override
  public void markEventProcessed(UUID eventId, String type, String result) {
    jdbc.update(
        """
        INSERT INTO stock.evenements_traites(event_id, event_type, result_value)
        VALUES (:id, :type, CAST(:result AS jsonb))
        """,
        new MapSqlParameterSource("id", eventId).addValue("type", type).addValue("result", result));
  }

  // ---------------------------------------------------------------- traceability

  @Override
  public void audit(
      String entity, long id, String action, Object before, Object after, String actor) {
    jdbc.update(
        """
        INSERT INTO stock.audit_entries(entity_type, entity_id, action, actor, before_value,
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

  @Override
  public void publish(String aggregate, long id, String type, Map<String, Object> payload) {
    jdbc.update(
        """
        INSERT INTO stock.outbox_events(id, aggregate_type, aggregate_id, event_type, payload)
        VALUES (:id, :aggregate, :aggregateId, :type, CAST(:payload AS jsonb))
        """,
        new MapSqlParameterSource("id", payload.get("id"))
            .addValue("aggregate", aggregate)
            .addValue("aggregateId", id)
            .addValue("type", type)
            .addValue("payload", json.writeValueAsString(payload)));
  }

  // ---------------------------------------------------------------- mapping

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    Timestamp value = rs.getTimestamp(column);
    return value == null ? null : value.toInstant();
  }

  private static Long nullableLong(ResultSet rs, String column) throws SQLException {
    long value = rs.getLong(column);
    return rs.wasNull() ? null : value;
  }

  private Product product(ResultSet rs, int row) throws SQLException {
    ProductDetails.Chemical chemical =
        rs.getBoolean("has_chemical")
            ? new ProductDetails.Chemical(
                rs.getString("formule"),
                rs.getString("numero_cas"),
                rs.getString("pictogrammes_danger"),
                rs.getString("classe_stockage"),
                rs.getString("incompatibilites"),
                nullableLong(rs, "fds_document_id"))
            : null;
    return new Product(
        rs.getLong("id"),
        new ProductDetails(
            rs.getString("reference"),
            rs.getString("nom"),
            ProductDetails.Type.valueOf(rs.getString("type")),
            rs.getString("unite"),
            rs.getString("reference_fabricant"),
            rs.getString("emplacement"),
            rs.getBigDecimal("stock_min"),
            chemical),
        rs.getBigDecimal("stock_actuel"),
        rs.getBoolean("actif"),
        rs.getLong("version"),
        instant(rs, "created_at"),
        instant(rs, "updated_at"));
  }

  private Lot lot(ResultSet rs, int row) throws SQLException {
    return new Lot(
        rs.getLong("id"),
        rs.getLong("produit_id"),
        rs.getString("numero_lot"),
        rs.getObject("date_reception", LocalDate.class),
        rs.getObject("date_peremption", LocalDate.class),
        rs.getBigDecimal("quantite_initiale"),
        rs.getBigDecimal("quantite_disponible"),
        rs.getString("emplacement"));
  }

  private Movement movement(ResultSet rs, int row) throws SQLException {
    return new Movement(
        rs.getLong("id"),
        rs.getLong("produit_id"),
        nullableLong(rs, "lot_id"),
        Movement.Type.valueOf(rs.getString("type")),
        rs.getBigDecimal("quantite"),
        rs.getBigDecimal("solde_apres"),
        rs.getString("motif"),
        nullableLong(rs, "intervention_id"),
        rs.getString("utilisateur"),
        instant(rs, "date_mouvement"));
  }
}
