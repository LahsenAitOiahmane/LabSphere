package com.labsphere.stock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.stock.adapter.in.messaging.PieceUsedListener;
import com.labsphere.stock.adapter.in.schedule.ExpiryJob;
import com.labsphere.stock.application.ExpiryService;
import com.labsphere.stock.application.MovementService;
import com.labsphere.stock.application.StockActor;
import com.labsphere.stock.domain.StockException;
import com.rabbitmq.client.Channel;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
class StockApiTest extends PostgresFixture {
  private static final RequestPostProcessor MANAGER = as("manager", "RESPONSABLE_POLE");
  private static final RequestPostProcessor TECHNICIAN = as("tech", "TECHNICIEN");
  @Autowired private MockMvc mvc;
  @Autowired private ObjectMapper json;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private Clock clock;
  @Autowired private ExpiryService expiry;
  @Autowired private ExpiryJob job;
  @Autowired private MovementService movements;
  @MockitoBean private JwtDecoder decoder;

  @Test
  void receiptsAndFefoConsumptionKeepTheLedgerAndBalancesConsistent() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long id = product("CHIMIQUE", "4", chemical());
    receive(id, "L-LATE", "6", today.plusDays(300), TECHNICIAN)
        .andExpect(jsonPath("$.product.currentStock").value(6.0))
        .andExpect(jsonPath("$.applied").value(true));
    receive(id, "L-SOON", "3", today.plusDays(20), TECHNICIAN).andExpect(status().isOk());
    receive(id, "L-DEAD", "5", today.minusDays(2), MANAGER).andExpect(status().isOk());
    receive(id, "L-SOON", "1", null, TECHNICIAN).andExpect(status().isConflict());

    // 4 units: 3 from L-SOON (first to expire), 1 from L-LATE; the expired lot is untouched.
    JsonNode out =
        read(
            consume(id, "4", UUID.randomUUID(), TECHNICIAN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.movements.length()").value(2))
                .andExpect(jsonPath("$.product.currentStock").value(10.0))
                .andExpect(jsonPath("$.product.level").value("NORMAL")));
    assertThat(out.get("movements").get(0).get("quantity").asDouble()).isEqualTo(-3.0);
    mvc.perform(get("/api/v1/stock-products/{id}/lots", id).with(as("u", "UTILISATEUR")))
        .andExpect(jsonPath("$[0].lotNumber").value("L-DEAD"))
        .andExpect(jsonPath("$[0].available").value(5.0))
        .andExpect(jsonPath("$[1].available").value(0.0))
        .andExpect(jsonPath("$[2].available").value(5.0));
    // Only 5 usable units remain (expired excluded): 6 is refused and nothing changes.
    consume(id, "6", UUID.randomUUID(), TECHNICIAN).andExpect(status().isUnprocessableEntity());
    consume(id, "1.5", UUID.randomUUID(), TECHNICIAN)
        .andExpect(jsonPath("$.product.currentStock").value(8.5))
        .andExpect(jsonPath("$.product.level").value("NORMAL"));

    mvc.perform(get("/api/v1/stock-products/{id}/movements", id).with(TECHNICIAN))
        .andExpect(jsonPath("$.total").value(6))
        .andExpect(jsonPath("$.items[0].balanceAfter").value(8.5));
    assertBalanceMatchesLots(id);
    assertThatThrownBy(
            () -> jdbc.update("DELETE FROM stock.mouvements_stock WHERE produit_id=?", id))
        .isInstanceOf(DataAccessException.class);
    assertThatThrownBy(
            () -> jdbc.queryForObject("SELECT count(*) FROM maintenance.private_probe", Long.class))
        .isInstanceOf(DataAccessException.class);
  }

  @Test
  void crossingTheMinimumRaisesOneAlertPerWorseningLevel() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long id = product("CONSOMMABLE", "5", null);
    receive(id, "L1", "8", today.plusDays(400), MANAGER).andExpect(status().isOk());
    consume(id, "2", UUID.randomUUID(), TECHNICIAN)
        .andExpect(jsonPath("$.product.level").value("NORMAL"));
    consume(id, "1", UUID.randomUUID(), TECHNICIAN)
        .andExpect(jsonPath("$.product.level").value("FAIBLE"));
    consume(id, "1", UUID.randomUUID(), TECHNICIAN)
        .andExpect(jsonPath("$.product.level").value("FAIBLE"));
    consume(id, "4", UUID.randomUUID(), TECHNICIAN)
        .andExpect(jsonPath("$.product.level").value("CRITIQUE"));
    assertThat(
            jdbc.queryForList(
                "SELECT payload->>'level' FROM stock.outbox_events"
                    + " WHERE event_type='StockSousSeuil.v1' AND aggregate_id=? ORDER BY created_at",
                String.class,
                id))
        .containsExactly("FAIBLE", "CRITIQUE");
    mvc.perform(
            get("/api/v1/stock-products")
                .param("belowMinimum", "true")
                .param("q", reference(id))
                .with(TECHNICIAN))
        .andExpect(jsonPath("$.total").value(1));
  }

  @Test
  void retriesAndRedeliveredEventsNeverDoubleCount() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long id = product("PIECE_DETACHEE", "0", null);
    receive(id, "L1", "10", null, MANAGER).andExpect(status().isOk());
    UUID key = UUID.randomUUID();
    consume(id, "2", key, TECHNICIAN).andExpect(jsonPath("$.applied").value(true));
    consume(id, "2", key, TECHNICIAN)
        .andExpect(jsonPath("$.applied").value(false))
        .andExpect(jsonPath("$.product.currentStock").value(8.0));
    consume(id, "3", key, TECHNICIAN).andExpect(status().isConflict());

    // Maintenance events go through the internal use case only (future RabbitMQ consumer).
    var pieceUsed =
        new MovementService.PieceUsed(
            UUID.randomUUID(), 42, id, "JNT-9", new BigDecimal("1.25"), "tech-maintenance");
    MovementService.Result applied = movements.applyPieceUsed(pieceUsed);
    assertThat(applied.applied()).isTrue();
    assertThat(applied.movements().get(0).interventionId()).isEqualTo(42L);
    assertThat(applied.movements().get(0).actor()).isEqualTo("tech-maintenance");
    assertThat(applied.product().currentStock()).isEqualByComparingTo("6.75");
    MovementService.Result redelivered = movements.applyPieceUsed(pieceUsed);
    assertThat(redelivered.applied()).isFalse();
    assertThat(redelivered.product().currentStock()).isEqualByComparingTo("6.75");
    assertThatThrownBy(
            () ->
                movements.applyPieceUsed(
                    new MovementService.PieceUsed(
                        UUID.randomUUID(), 42, id, null, new BigDecimal("99"), "tech")))
        .isInstanceOf(StockException.class);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM stock.mouvements_stock WHERE produit_id=? AND intervention_id=42",
                Long.class,
                id))
        .isEqualTo(1);
    assertBalanceMatchesLots(id);
    assertThat(today).isNotNull();
  }

  @Test
  void brokerDeliveryIsIdempotentAndRejectsMalformedEvents() throws Exception {
    long id = product("PIECE_DETACHEE", "2", null);
    receive(id, "BROKER-LOT", "5", null, MANAGER).andExpect(status().isOk());
    var listener = new PieceUsedListener(movements, json);
    UUID eventId = UUID.randomUUID();
    var properties = new MessageProperties();
    properties.setMessageId(eventId.toString());
    properties.setReceivedRoutingKey("PieceUsed.v1");
    var envelope =
        Map.of(
            "id",
            eventId,
            "schemaVersion",
            1,
            "producer",
            "maintenance-service",
            "actor",
            "tech-maintenance",
            "interventionId",
            84L,
            "productId",
            id,
            "quantity",
            new BigDecimal("4"));
    var message = new Message(json.writeValueAsBytes(envelope), properties);
    Channel channel = org.mockito.Mockito.mock(Channel.class);
    listener.receive(message, channel);
    listener.receive(message, channel);
    org.mockito.Mockito.verify(channel, org.mockito.Mockito.times(2)).basicAck(0, false);
    assertThat(
            jdbc.queryForObject(
                "SELECT stock_actuel FROM stock.produits_stock WHERE id=?", BigDecimal.class, id))
        .isEqualByComparingTo("1");
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM stock.mouvements_stock WHERE produit_id=? AND intervention_id=84",
                Long.class,
                id))
        .isEqualTo(1);
    listener.receive(new Message("{".getBytes(StandardCharsets.UTF_8), properties), channel);
    properties.setMessageId(UUID.randomUUID().toString());
    listener.receive(new Message(message.getBody(), properties), channel);
    properties.setReceivedRoutingKey("Unexpected.v1");
    listener.receive(new Message(message.getBody(), properties), channel);
    properties.setReceivedRoutingKey("PieceUsed.v1");
    var excessive = new HashMap<String, Object>(envelope);
    excessive.put("id", properties.getMessageId());
    excessive.put("quantity", new BigDecimal("2"));
    listener.receive(new Message(json.writeValueAsBytes(excessive), properties), channel);
    org.mockito.Mockito.verify(channel, org.mockito.Mockito.times(4)).basicReject(0, false);
    org.mockito.Mockito.verifyNoMoreInteractions(channel);

    var unavailable = org.mockito.Mockito.mock(MovementService.class);
    org.mockito.Mockito.when(unavailable.applyPieceUsed(org.mockito.ArgumentMatchers.any()))
        .thenThrow(new org.springframework.dao.DataAccessResourceFailureException("fixture"));
    var retryChannel = org.mockito.Mockito.mock(Channel.class);
    properties.setMessageId(eventId.toString());
    new PieceUsedListener(unavailable, json).receive(message, retryChannel);
    org.mockito.Mockito.verify(retryChannel).basicReject(0, true);
    org.mockito.Mockito.verifyNoMoreInteractions(retryChannel);
    assertBalanceMatchesLots(id);
  }

  @Test
  void aUserCannotSubmitAForgedMaintenanceEvent() throws Exception {
    long id = product("PIECE_DETACHEE", "0", null);
    receive(id, "L1", "10", null, MANAGER).andExpect(status().isOk());
    Map<String, Object> forged =
        Map.of(
            "eventId", UUID.randomUUID(), "interventionId", 77, "productId", id, "quantity", "5");
    for (RequestPostProcessor who : List.of(TECHNICIAN, MANAGER, as("dir", "DIRECTEUR"))) {
      postJson("/api/v1/stock-events/piece-used", forged, who).andExpect(status().isNotFound());
    }
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM stock.mouvements_stock WHERE produit_id=? AND intervention_id=77",
                Long.class,
                id))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "SELECT stock_actuel FROM stock.produits_stock WHERE id=?", BigDecimal.class, id))
        .isEqualByComparingTo("10");
    // Manual usage stays available to technicians.
    consume(id, "1", UUID.randomUUID(), TECHNICIAN)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.product.currentStock").value(9.0));
  }

  @Test
  void parallelConsumptionsNeverOversellOrGoNegative() throws Exception {
    long id = product("CONSOMMABLE", "0", null);
    receive(id, "L1", "5", null, MANAGER).andExpect(status().isOk());
    List<Callable<String>> calls = new ArrayList<>();
    for (int i = 0; i < 10; i++) {
      StockActor technician =
          new StockActor("tech-" + UUID.randomUUID(), Set.of("TECHNICIEN"), Set.of());
      calls.add(
          () -> {
            try {
              movements.consume(
                  id, BigDecimal.ONE, "Parallèle", null, UUID.randomUUID(), technician);
              return "OK";
            } catch (StockException refused) {
              return refused.kind().name();
            }
          });
    }
    List<String> outcomes = new ArrayList<>();
    try (var pool = Executors.newFixedThreadPool(10)) {
      for (var future : pool.invokeAll(calls)) outcomes.add(future.get());
    }
    assertThat(outcomes.stream().filter("OK"::equals).count()).isEqualTo(5);
    assertThat(outcomes.stream().filter("INVALID_TRANSITION"::equals).count()).isEqualTo(5);
    mvc.perform(get("/api/v1/stock-products/{id}", id).with(TECHNICIAN))
        .andExpect(jsonPath("$.currentStock").value(0.0));
    assertBalanceMatchesLots(id);
  }

  @Test
  void adjustmentsCatalogueAndPermissions() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long id = product("CONSOMMABLE", "1", null);
    long lot =
        read(receive(id, "L1", "4", null, MANAGER)).get("movements").get(0).get("lotId").asLong();
    adjust(id, lot, "-1", "Casse", TECHNICIAN).andExpect(status().isForbidden());
    adjust(id, lot, "-1", " ", MANAGER).andExpect(status().isBadRequest());
    adjust(id, lot, "-5", "Inventaire", MANAGER).andExpect(status().isUnprocessableEntity());
    adjust(id, lot, "1", "Inventaire", MANAGER).andExpect(status().isUnprocessableEntity());
    adjust(id, 987654321L, "-1", "x", MANAGER).andExpect(status().isNotFound());
    adjust(id, lot, "-1.5", "Casse flacon", MANAGER)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.movements[0].type").value("AJUSTEMENT"))
        .andExpect(jsonPath("$.product.currentStock").value(2.5));

    mvc.perform(get("/api/v1/stock-products")).andExpect(status().isUnauthorized());
    consume(id, "1", UUID.randomUUID(), as("u", "UTILISATEUR")).andExpect(status().isForbidden());
    productRequest("CONSOMMABLE", "0", null, TECHNICIAN).andExpect(status().isForbidden());
    Map<String, Object> wrongCas = productBody("CHIMIQUE", "0", Map.of("casNumber", "64-17-6"));
    postJson("/api/v1/stock-products", wrongCas, MANAGER).andExpect(status().isBadRequest());
    postJson("/api/v1/stock-products", productBody("PIECE_DETACHEE", "0", chemical()), MANAGER)
        .andExpect(status().isBadRequest());
    Map<String, Object> duplicate = productBody("CONSOMMABLE", "0", null);
    duplicate.put("reference", reference(id));
    postJson("/api/v1/stock-products", duplicate, MANAGER).andExpect(status().isConflict());

    Map<String, Object> update = productBody("CONSOMMABLE", "2", null);
    update.put("reference", reference(id));
    update.put("name", "Gants nitrile M");
    mvc.perform(
            put("/api/v1/stock-products/{id}", id)
                .with(MANAGER)
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(update)))
        .andExpect(status().isOk())
        .andExpect(header().string("ETag", "\"1\""))
        .andExpect(jsonPath("$.currentStock").value(2.5))
        .andExpect(jsonPath("$.level").value("NORMAL"));
    mvc.perform(
            put("/api/v1/stock-products/{id}", id)
                .with(MANAGER)
                .header("If-Match", "\"0\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(update)))
        .andExpect(status().isConflict());
    update.put("type", "CHIMIQUE");
    mvc.perform(
            put("/api/v1/stock-products/{id}", id)
                .with(MANAGER)
                .header("If-Match", "\"1\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(update)))
        .andExpect(status().isConflict());
    mvc.perform(delete("/api/v1/stock-products/{id}", id).with(MANAGER).header("If-Match", "\"1\""))
        .andExpect(status().isUnprocessableEntity());
    consume(id, "2.5", UUID.randomUUID(), TECHNICIAN).andExpect(status().isOk());
    mvc.perform(delete("/api/v1/stock-products/{id}", id).with(MANAGER).header("If-Match", "\"1\""))
        .andExpect(status().isNoContent());
    receive(id, "L2", "1", null, MANAGER).andExpect(status().isConflict());
    mvc.perform(get("/api/v1/stock-products/{id}", 987654321L).with(TECHNICIAN))
        .andExpect(status().isNotFound());
    mvc.perform(get("/api/v1/stock-products").param("size", "101").with(TECHNICIAN))
        .andExpect(status().isBadRequest());
    assertThat(today).isNotNull();
  }

  @Test
  void expiringLotsAreListedAndAlertedOnce() throws Exception {
    LocalDate today = LocalDate.now(clock);
    long id = product("CHIMIQUE", "0", null);
    receive(id, "L-SOON", "2", today.plusDays(7), MANAGER).andExpect(status().isOk());
    receive(id, "L-GONE", "2", today.minusDays(1), MANAGER).andExpect(status().isOk());
    receive(id, "L-FAR", "2", today.plusDays(200), MANAGER).andExpect(status().isOk());
    JsonNode lots =
        read(
            mvc.perform(
                    get("/api/v1/stock-lots/expiring").param("withinDays", "30").with(TECHNICIAN))
                .andExpect(status().isOk()));
    List<String> mine = new ArrayList<>();
    lots.forEach(
        lot -> {
          if (lot.get("productId").asLong() == id) mine.add(lot.get("lotNumber").asText());
        });
    assertThat(mine).containsExactly("L-GONE", "L-SOON");
    mvc.perform(get("/api/v1/stock-lots/expiring").param("withinDays", "400").with(TECHNICIAN))
        .andExpect(status().isBadRequest());
    assertThat(expiry.scan(today)).isGreaterThanOrEqualTo(2);
    assertThat(expiry.scan(today)).isZero();
    assertThat(job.run()).isZero();
    assertThat(
            jdbc.queryForList(
                "SELECT event_type FROM stock.outbox_events e JOIN stock.lots_stock l ON l.id=e.aggregate_id"
                    + " WHERE e.aggregate_type='Lot' AND l.produit_id=? ORDER BY event_type",
                String.class,
                id))
        .containsExactly("LotPeremption.EXPIRED.v1", "LotPeremption.SOON.v1");
  }

  private void assertBalanceMatchesLots(long id) {
    BigDecimal balance =
        jdbc.queryForObject(
            "SELECT stock_actuel FROM stock.produits_stock WHERE id=?", BigDecimal.class, id);
    BigDecimal lots =
        jdbc.queryForObject(
            "SELECT coalesce(sum(quantite_disponible),0) FROM stock.lots_stock WHERE produit_id=?",
            BigDecimal.class,
            id);
    BigDecimal ledger =
        jdbc.queryForObject(
            "SELECT coalesce(sum(quantite),0) FROM stock.mouvements_stock WHERE produit_id=?",
            BigDecimal.class,
            id);
    assertThat(balance).isEqualByComparingTo(lots);
    assertThat(balance).isEqualByComparingTo(ledger);
  }

  private static Map<String, Object> chemical() {
    return Map.of("formula", "C2H6O", "casNumber", "64-17-5", "hazardPictograms", "GHS02, GHS07");
  }

  private Map<String, Object> productBody(
      String type, String minimum, Map<String, Object> chemical) {
    Map<String, Object> body = new HashMap<>();
    body.put("reference", "REF-" + UUID.randomUUID());
    body.put("name", "Produit de test");
    body.put("type", type);
    body.put("unit", "unite");
    body.put("minimumStock", minimum);
    body.put("chemical", chemical);
    return body;
  }

  private ResultActions productRequest(
      String type, String minimum, Map<String, Object> chemical, RequestPostProcessor who)
      throws Exception {
    return postJson("/api/v1/stock-products", productBody(type, minimum, chemical), who);
  }

  private long product(String type, String minimum, Map<String, Object> chemical) throws Exception {
    return read(productRequest(type, minimum, chemical, MANAGER).andExpect(status().isCreated()))
        .get("id")
        .asLong();
  }

  private String reference(long id) {
    return jdbc.queryForObject(
        "SELECT reference FROM stock.produits_stock WHERE id=?", String.class, id);
  }

  private ResultActions receive(
      long id, String lot, String quantity, LocalDate expires, RequestPostProcessor who)
      throws Exception {
    Map<String, Object> body = new HashMap<>();
    body.put("lotNumber", lot);
    body.put("quantity", quantity);
    body.put("receivedOn", LocalDate.now(clock).minusDays(5).toString());
    body.put("expiresOn", expires == null ? null : expires.toString());
    return command("/api/v1/stock-products/" + id + "/receipts", body, UUID.randomUUID(), who);
  }

  private ResultActions consume(long id, String quantity, UUID key, RequestPostProcessor who)
      throws Exception {
    return command(
        "/api/v1/stock-products/" + id + "/consumptions",
        Map.of("quantity", quantity, "reason", "Analyse de routine"),
        key,
        who);
  }

  private ResultActions adjust(
      long id, long lot, String delta, String reason, RequestPostProcessor who) throws Exception {
    return command(
        "/api/v1/stock-products/" + id + "/adjustments",
        Map.of("lotId", lot, "delta", delta, "reason", reason),
        UUID.randomUUID(),
        who);
  }

  private ResultActions command(String url, Object payload, UUID key, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post(url)
            .with(who)
            .header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(payload)));
  }

  private ResultActions postJson(String url, Object payload, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(
        post(url).with(who).contentType(MediaType.APPLICATION_JSON).content(body(payload)));
  }

  private String body(Object value) {
    return json.writeValueAsString(value);
  }

  private JsonNode read(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString());
  }

  private static RequestPostProcessor as(String subject, String role) {
    return jwt()
        .jwt(token -> token.subject(subject).claim("pole_codes", List.of()))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }
}
