package com.labsphere.calibration;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.calibration.adapter.in.web.AuditController;
import com.labsphere.calibration.adapter.in.web.CalibrationDtos;
import com.labsphere.calibration.adapter.in.web.PlanController;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.TrafficLight;
import java.io.IOException;
import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

/** The published OpenAPI document must stay in step with the DTOs and enums. */
class CalibrationContractTest {
  @Test
  void versionedContractMatchesDtosStatesAndRoutes() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/calibration-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> schemas = (Map<?, ?>) ((Map<?, ?>) spec.get("components")).get("schemas");
      assertProperties(schemas, "Calibration", CalibrationDtos.CalibrationResponse.class);
      assertProperties(schemas, "CalibrationRequest", CalibrationDtos.CalibrationRequest.class);
      assertProperties(schemas, "MeasuresRequest", CalibrationDtos.MeasuresRequest.class);
      assertProperties(schemas, "Plan", CalibrationDtos.PlanResponse.class);
      assertProperties(schemas, "PlanRequest", CalibrationDtos.PlanRequest.class);
      assertProperties(schemas, "PlanUpdateRequest", PlanController.PlanUpdateRequest.class);
      assertProperties(schemas, "NonConformityRequest", CalibrationDtos.NonConformityRequest.class);
      assertEnum(schemas, "CalibrationStatus", CalibrationStatus.values());
      assertEnum(schemas, "Conformity", Conformity.values());
      assertEnum(schemas, "NonConformityStatus", NonConformity.Status.values());
      assertEnum(schemas, "Light", TrafficLight.Light.values());
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      // Read-only audit route, checked against the controller records.
      assertThat(paths.containsKey("/api/v1/audit/calibration")).isTrue();
      assertProperties(schemas, "AuditEntry", AuditController.Entry.class);
      assertProperties(schemas, "AuditPage", AuditController.Page.class);
      for (String path :
          List.of(
              "/api/v1/calibrations/{id}/measures",
              "/api/v1/calibrations/{id}/submission",
              "/api/v1/calibrations/{id}/decision",
              "/api/v1/calibrations/{id}/signature",
              "/api/v1/non-conformities/{id}/analysis",
              "/api/v1/non-conformities/{id}/treatment",
              "/api/v1/non-conformities/{id}/verification-request",
              "/api/v1/non-conformities/{id}/verification",
              "/api/v1/equipment-status/{equipmentId}")) {
        assertThat(paths.containsKey(path)).as(path).isTrue();
      }
    }
  }

  private static void assertProperties(Map<?, ?> schemas, String name, Class<?> dto) {
    Map<?, ?> properties = (Map<?, ?>) ((Map<?, ?>) schemas.get(name)).get("properties");
    assertThat(properties.keySet().stream().map(Object::toString).toList())
        .as(name)
        .containsExactlyInAnyOrderElementsOf(
            Arrays.stream(dto.getRecordComponents()).map(RecordComponent::getName).toList());
  }

  private static void assertEnum(Map<?, ?> schemas, String name, Enum<?>[] values) {
    assertThat(((Map<?, ?>) schemas.get(name)).get("enum"))
        .isEqualTo(Arrays.stream(values).map(Enum::name).toList());
  }
}
