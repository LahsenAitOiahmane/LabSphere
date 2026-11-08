package com.labsphere.maintenance;

import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.labsphere.maintenance.application.EquipmentDirectory;
import com.labsphere.maintenance.application.EquipmentDirectory.EquipmentRef;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Shared HTTP helpers. Equipment-service is replaced by an in-memory directory. */
abstract class MaintenanceTestSupport extends PostgresFixture {
  private static final AtomicInteger POLES = new AtomicInteger();
  private static final AtomicLong EQUIPMENT_IDS = new AtomicLong(1000);
  protected final Map<Long, EquipmentRef> equipments = new ConcurrentHashMap<>();
  @Autowired protected MockMvc mvc;
  @Autowired protected ObjectMapper json;
  @MockitoBean protected EquipmentDirectory directory;
  @MockitoBean protected JwtDecoder decoder;
  protected String pole;
  protected String type;

  @BeforeEach
  void freshScope() {
    int n = POLES.incrementAndGet();
    pole = "P" + n;
    type = "T" + n;
    when(directory.find(anyLong()))
        .thenAnswer(call -> Optional.ofNullable(equipments.get(call.<Long>getArgument(0))));
  }

  protected long equipment(String inPole) {
    return equipment(inPole, false);
  }

  protected long equipment(String inPole, boolean archived) {
    long id = EQUIPMENT_IDS.incrementAndGet();
    equipments.put(
        id, new EquipmentRef(id, "CAC-" + inPole + "-" + type + "-" + id, inPole, type, archived));
    return id;
  }

  protected JsonNode declare(long equipmentId, RequestPostProcessor who) throws Exception {
    return read(
        mvc.perform(
                post("/api/v1/interventions")
                    .with(who)
                    .header("Idempotency-Key", UUID.randomUUID())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        body(
                            Map.of(
                                "equipmentId",
                                equipmentId,
                                "type",
                                "CORRECTIVE",
                                "criticality",
                                "ELEVEE",
                                "description",
                                "Le spectromètre ne démarre plus"))))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  protected JsonNode read(String content) {
    return json.readTree(content);
  }

  protected String body(Object value) {
    return json.writeValueAsString(value);
  }

  protected static String etag(long version) {
    return "\"" + version + "\"";
  }

  /** A caller with the given subject, one role and optional pole claims. */
  protected static RequestPostProcessor as(String subject, String role, String... poles) {
    return jwt()
        .jwt(token -> token.subject(subject).claim("pole_codes", List.of(poles)))
        .authorities(new SimpleGrantedAuthority("ROLE_" + role));
  }
}
