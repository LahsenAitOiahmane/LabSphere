package com.labsphere.maintenance;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.maintenance.adapter.in.web.AuditController;
import com.labsphere.maintenance.adapter.in.web.InterventionDtos;
import com.labsphere.maintenance.adapter.in.web.PlanController;
import com.labsphere.maintenance.domain.Criticality;
import com.labsphere.maintenance.domain.InterventionStatus;
import com.labsphere.maintenance.domain.InterventionType;
import java.io.IOException;
import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.Map;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

/** The published OpenAPI document must stay in step with the DTOs and enums. */
class MaintenanceContractTest {
  @Test
  void versionedContractMatchesDtosStatesAndRoutes() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/maintenance-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> schemas = (Map<?, ?>) ((Map<?, ?>) spec.get("components")).get("schemas");
      assertProperties(schemas, "Intervention", InterventionDtos.InterventionResponse.class);
      assertProperties(schemas, "InterventionRequest", InterventionDtos.InterventionRequest.class);
      assertProperties(schemas, "AssignmentRequest", InterventionDtos.AssignmentRequest.class);
      assertProperties(schemas, "ResolutionRequest", InterventionDtos.ResolutionRequest.class);
      assertProperties(schemas, "Plan", PlanController.PlanResponse.class);
      assertProperties(schemas, "PlanRequest", PlanController.PlanRequest.class);
      assertProperties(schemas, "PlanUpdateRequest", PlanController.PlanUpdateRequest.class);
      assertEnum(schemas, "InterventionStatus", InterventionStatus.values());
      assertEnum(schemas, "InterventionType", InterventionType.values());
      assertEnum(schemas, "Criticality", Criticality.values());
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      // Read-only audit route, checked against the controller records.
      assertThat(paths.containsKey("/api/v1/audit/maintenance")).isTrue();
      assertProperties(schemas, "AuditEntry", AuditController.Entry.class);
      assertProperties(schemas, "AuditPage", AuditController.Page.class);
      assertThat(keys((Map<?, ?>) paths.get("/api/v1/interventions"))).contains("get", "post");
      assertThat(keys((Map<?, ?>) paths.get("/api/v1/maintenance-plans/{id}")))
          .contains("get", "put", "delete");
      for (String action :
          new String[] {
            "assignment", "start", "resolution", "validation", "rejection", "cancellation"
          }) {
        assertThat(paths.containsKey("/api/v1/interventions/{id}/" + action)).isTrue();
      }
    }
  }

  private static void assertProperties(Map<?, ?> schemas, String name, Class<?> dto) {
    Map<?, ?> properties = (Map<?, ?>) ((Map<?, ?>) schemas.get(name)).get("properties");
    assertThat(keys(properties))
        .as(name)
        .containsExactlyInAnyOrderElementsOf(
            Arrays.stream(dto.getRecordComponents()).map(RecordComponent::getName).toList());
  }

  private static void assertEnum(Map<?, ?> schemas, String name, Enum<?>[] values) {
    assertThat(((Map<?, ?>) schemas.get(name)).get("enum"))
        .isEqualTo(Arrays.stream(values).map(Enum::name).toList());
  }

  private static java.util.List<String> keys(Map<?, ?> map) {
    return map.keySet().stream().map(Object::toString).toList();
  }
}
