package com.labsphere.equipment.application;

import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentDetails;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EquipmentStore {
  record Reference(long id, String code, String name) {}

  enum Catalog {
    POLES,
    TYPES
  }

  Optional<Equipment> find(long id);

  EquipmentPage<Equipment> search(EquipmentSearch search, EquipmentActor actor);

  Equipment create(EquipmentDetails details, UUID requestKey, String actor);

  Equipment update(Equipment existing, EquipmentDetails details, String actor);

  void archive(Equipment existing, String actor);

  List<Reference> references(Catalog catalog, EquipmentActor actor, int page, int size);

  Reference addReference(Catalog catalog, String code, String name, String actor);
}
