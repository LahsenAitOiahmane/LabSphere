package com.labsphere.maintenance.application;

import java.util.Optional;

/**
 * Outbound port to equipment-service. Maintenance never reads the equipment schema; it asks the
 * owner over its API with the caller's own token, so pole visibility is enforced twice.
 */
public interface EquipmentDirectory {
  record EquipmentRef(long id, String code, String pole, String type, boolean archived) {}

  /** Empty when the equipment does not exist or is not visible to the current caller. */
  Optional<EquipmentRef> find(long equipmentId);
}
