package com.labsphere.gateway;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

/** Bounded relay for the equipment API. Authentication is validated again downstream. */
@RestController
public final class EquipmentProxy {
  private final UpstreamRelay upstream;

  public EquipmentProxy(@Value("${EQUIPMENT_SERVICE_URL:http://localhost:8082}") String url) {
    upstream = new UpstreamRelay(url, "EQUIPMENT_SERVICE_URL");
  }

  @RequestMapping(
      value = {
        "/api/v1/equipments",
        "/api/v1/equipments/{id:[0-9]+}",
        "/api/v1/equipment-references/{catalog:poles|types}"
      },
      method = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.DELETE})
  public ResponseEntity<byte[]> relay(HttpServletRequest incoming) {
    return upstream.forward(incoming);
  }
}
