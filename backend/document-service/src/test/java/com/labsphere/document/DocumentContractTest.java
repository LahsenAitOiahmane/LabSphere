package com.labsphere.document;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.document.adapter.in.web.AuditController;
import com.labsphere.document.application.DocumentService;
import com.labsphere.document.domain.DocumentEntry;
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

/** The published OpenAPI document must stay in step with the records and routes. */
class DocumentContractTest {
  @Test
  void versionedContractMatchesRecordsCategoriesAndRoutes() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/document-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> schemas = (Map<?, ?>) ((Map<?, ?>) spec.get("components")).get("schemas");
      assertProperties(schemas, "Document", DocumentEntry.class);
      assertProperties(schemas, "DocumentVersion", DocumentService.Version.class);
      assertProperties(schemas, "AuditEntry", AuditController.Entry.class);
      assertProperties(schemas, "AuditPage", AuditController.Page.class);
      assertThat(((Map<?, ?>) schemas.get("DocumentCategory")).get("enum"))
          .isEqualTo(List.of("CERTIFICAT", "MANUEL", "FACTURE", "FDS", "RAPPORT", "AUTRE"));
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      assertThat(paths.keySet().stream().map(Object::toString).toList())
          .containsExactlyInAnyOrder(
              "/api/v1/documents",
              "/api/v1/documents/{id}",
              "/api/v1/documents/{id}/versions",
              "/api/v1/documents/{id}/archive",
              "/api/v1/documents/{id}/content",
              "/api/v1/audit/document");
    }
  }

  private static void assertProperties(Map<?, ?> schemas, String name, Class<?> record) {
    Map<?, ?> properties = (Map<?, ?>) ((Map<?, ?>) schemas.get(name)).get("properties");
    assertThat(properties.keySet().stream().map(Object::toString).toList())
        .as(name)
        .containsExactlyInAnyOrderElementsOf(
            Arrays.stream(record.getRecordComponents()).map(RecordComponent::getName).toList());
  }
}
