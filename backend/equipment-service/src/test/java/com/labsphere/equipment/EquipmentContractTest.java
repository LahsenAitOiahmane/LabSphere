package com.labsphere.equipment;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.equipment.adapter.in.web.AuditController;
import com.labsphere.equipment.adapter.in.web.EquipmentRequest;
import com.labsphere.equipment.adapter.in.web.EquipmentResponse;
import com.labsphere.equipment.domain.EquipmentStatus;
import java.io.IOException;
import java.util.Arrays;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

class EquipmentContractTest {
  @Test
  void versionedContractMatchesDtoFieldsAndStates() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/equipment-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> components = (Map<?, ?>) spec.get("components");
      Map<?, ?> schemas = (Map<?, ?>) components.get("schemas");
      assertProperties((Map<?, ?>) schemas.get("Equipment"), EquipmentResponse.class);
      assertProperties((Map<?, ?>) schemas.get("EquipmentRequest"), EquipmentRequest.class);
      assertThat(((Map<?, ?>) schemas.get("EquipmentStatus")).get("enum"))
          .isEqualTo(Arrays.stream(EquipmentStatus.values()).map(Enum::name).toList());
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      // Read-only audit route, checked against the controller records.
      assertThat(paths.containsKey("/api/v1/audit/equipment")).isTrue();
      assertProperties((Map<?, ?>) schemas.get("AuditEntry"), AuditController.Entry.class);
      assertProperties((Map<?, ?>) schemas.get("AuditPage"), AuditController.Page.class);
      assertThat(
              ((Map<?, ?>) paths.get("/api/v1/equipments"))
                  .keySet().stream().map(Object::toString).toList())
          .contains("get", "post");
      assertThat(
              ((Map<?, ?>) paths.get("/api/v1/equipments/{id}"))
                  .keySet().stream().map(Object::toString).toList())
          .contains("get", "put", "delete");
    }
  }

  private void assertProperties(Map<?, ?> schema, Class<?> dto) {
    Map<?, ?> properties = (Map<?, ?>) schema.get("properties");
    assertThat(properties.keySet().stream().map(Object::toString).toList())
        .containsExactlyInAnyOrderElementsOf(
            Arrays.stream(dto.getRecordComponents())
                .map(java.lang.reflect.RecordComponent::getName)
                .toList());
  }
}
