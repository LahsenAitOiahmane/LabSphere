package com.labsphere.notification;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.notification.adapter.in.web.AuditController;
import com.labsphere.notification.adapter.in.web.DigestPreferencesController;
import com.labsphere.notification.adapter.in.web.NotificationDtos;
import com.labsphere.notification.domain.AlertLevel;
import com.labsphere.notification.domain.AlertStatus;
import com.labsphere.notification.domain.AlertType;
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
class NotificationContractTest {
  @Test
  void versionedContractMatchesDtosEnumsAndRoutes() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/notification-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> schemas = (Map<?, ?>) ((Map<?, ?>) spec.get("components")).get("schemas");
      assertProperties(schemas, "Alert", NotificationDtos.AlertResponse.class);
      assertProperties(schemas, "AlertPage", NotificationDtos.AlertPage.class);
      assertProperties(schemas, "PreferencesRequest", NotificationDtos.PreferencesRequest.class);
      assertProperties(schemas, "Preferences", NotificationDtos.PreferencesResponse.class);
      assertEnum(schemas, "AlertType", AlertType.values());
      assertEnum(schemas, "AlertLevel", AlertLevel.values());
      assertEnum(schemas, "AlertStatus", AlertStatus.values());
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      // Read-only audit route, checked against the controller records.
      assertThat(paths.containsKey("/api/v1/audit/notification")).isTrue();
      assertProperties(schemas, "AuditEntry", AuditController.Entry.class);
      assertProperties(schemas, "AuditPage", AuditController.Page.class);
      assertProperties(schemas, "DigestPreference", DigestPreferencesController.Preference.class);
      // No route accepts events: they only arrive through the internal consumer.
      assertThat(paths.keySet().stream().map(Object::toString).toList())
          .containsExactlyInAnyOrder(
              "/api/v1/alerts",
              "/api/v1/alerts/{id}",
              "/api/v1/alerts/{id}/acknowledgement",
              "/api/v1/notification-preferences",
              "/api/v1/notification-preferences/digest",
              "/api/v1/audit/notification");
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
