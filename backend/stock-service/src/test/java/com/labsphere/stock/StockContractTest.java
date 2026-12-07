package com.labsphere.stock;

import static org.assertj.core.api.Assertions.assertThat;

import com.labsphere.stock.adapter.in.web.AuditController;
import com.labsphere.stock.adapter.in.web.StockDtos;
import com.labsphere.stock.domain.Movement;
import com.labsphere.stock.domain.ProductDetails;
import com.labsphere.stock.domain.StockLevel;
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
class StockContractTest {
  @Test
  void versionedContractMatchesDtosEnumsAndRoutes() throws IOException {
    try (var stream =
        Objects.requireNonNull(getClass().getResourceAsStream("/openapi/stock-api.yaml"))) {
      Map<?, ?> spec = new Yaml(new SafeConstructor(new LoaderOptions())).load(stream);
      assertThat(spec.get("openapi")).isEqualTo("3.1.0");
      Map<?, ?> schemas = (Map<?, ?>) ((Map<?, ?>) spec.get("components")).get("schemas");
      assertProperties(schemas, "Product", StockDtos.ProductResponse.class);
      assertProperties(schemas, "ProductRequest", StockDtos.ProductRequest.class);
      assertProperties(schemas, "Chemical", StockDtos.ChemicalRequest.class);
      assertProperties(schemas, "ReceiptRequest", StockDtos.ReceiptRequest.class);
      assertProperties(schemas, "ConsumptionRequest", StockDtos.ConsumptionRequest.class);
      assertProperties(schemas, "AdjustmentRequest", StockDtos.AdjustmentRequest.class);
      assertEnum(schemas, "ProductType", ProductDetails.Type.values());
      assertEnum(schemas, "StockLevel", StockLevel.values());
      assertEnum(schemas, "MovementType", Movement.Type.values());
      Map<?, ?> paths = (Map<?, ?>) spec.get("paths");
      // Read-only audit route, checked against the controller records.
      assertThat(paths.containsKey("/api/v1/audit/stock")).isTrue();
      assertProperties(schemas, "AuditEntry", AuditController.Entry.class);
      assertProperties(schemas, "AuditPage", AuditController.Page.class);
      for (String path :
          List.of(
              "/api/v1/stock-products/{id}/receipts",
              "/api/v1/stock-products/{id}/consumptions",
              "/api/v1/stock-products/{id}/adjustments",
              "/api/v1/stock-lots/expiring")) {
        assertThat(paths.containsKey(path)).as(path).isTrue();
      }
      // Maintenance events are internal only; they must never appear in the public contract.
      assertThat(
              paths.keySet().stream()
                  .map(Object::toString)
                  .filter(path -> path.startsWith("/api/v1/stock-events"))
                  .toList())
          .isEmpty();
      assertThat(schemas.containsKey("PieceUsedRequest")).isFalse();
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
