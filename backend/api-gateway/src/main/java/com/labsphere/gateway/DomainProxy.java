package com.labsphere.gateway;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/**
 * Explicit route allow-list for the maintenance, calibration and stock APIs. Each route goes to one
 * fixed internal origin; unknown paths are 404 here and never reach a service. Mirrors the
 * services' OpenAPI documents.
 */
@RestController
public final class DomainProxy {
  private static final String ID = "{id:[0-9]+}";
  private final UpstreamRelay maintenance;
  private final UpstreamRelay calibration;
  private final UpstreamRelay stock;

  public DomainProxy(
      @Value("${MAINTENANCE_SERVICE_URL:http://localhost:8083}") String maintenanceUrl,
      @Value("${CALIBRATION_SERVICE_URL:http://localhost:8084}") String calibrationUrl,
      @Value("${STOCK_SERVICE_URL:http://localhost:8085}") String stockUrl) {
    maintenance = new UpstreamRelay(maintenanceUrl, "MAINTENANCE_SERVICE_URL");
    calibration = new UpstreamRelay(calibrationUrl, "CALIBRATION_SERVICE_URL");
    stock = new UpstreamRelay(stockUrl, "STOCK_SERVICE_URL");
  }

  @RequestMapping(
      value = {
        "/api/v1/interventions",
        "/api/v1/interventions/" + ID,
        "/api/v1/interventions/"
            + ID
            + "/{action:assignment|start|resolution|validation|rejection|cancellation|history|parts}",
        "/api/v1/maintenance-plans",
        "/api/v1/maintenance-plans/" + ID,
        "/api/v1/maintenance-providers",
        "/api/v1/maintenance-providers/" + ID
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> maintenance(HttpServletRequest incoming) {
    return maintenance.forward(incoming);
  }

  @RequestMapping(
      value = {
        "/api/v1/calibrations",
        "/api/v1/calibrations/" + ID,
        "/api/v1/calibrations/" + ID + "/{action:measures|submission|decision|signature}",
        "/api/v1/calibration-plans",
        "/api/v1/calibration-plans/" + ID,
        "/api/v1/calibration-standards",
        "/api/v1/calibration-standards/" + ID,
        "/api/v1/non-conformities",
        "/api/v1/non-conformities/" + ID,
        "/api/v1/non-conformities/"
            + ID
            + "/{action:analysis|actions|treatment|verification-request|verification}",
        "/api/v1/non-conformities/" + ID + "/actions/{actionId:[0-9]+}/completion",
        "/api/v1/equipment-status/{equipmentId:[0-9]+}"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> calibration(HttpServletRequest incoming) {
    return calibration.forward(incoming);
  }

  @RequestMapping(
      value = {
        "/api/v1/stock-products",
        "/api/v1/stock-products/" + ID,
        "/api/v1/stock-products/"
            + ID
            + "/{action:lots|movements|receipts|consumptions|adjustments}",
        "/api/v1/stock-events/piece-used",
        "/api/v1/stock-lots/expiring"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> stock(HttpServletRequest incoming) {
    return stock.forward(incoming);
  }
}
