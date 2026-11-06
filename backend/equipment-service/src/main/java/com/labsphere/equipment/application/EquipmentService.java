package com.labsphere.equipment.application;

import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class EquipmentService {
  private final EquipmentStore store;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification =
          "The transaction-scoped use cases intentionally share the Spring-managed persistence port.")
  public EquipmentService(EquipmentStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public EquipmentPage<Equipment> search(EquipmentSearch search, EquipmentActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) {
      throw new EquipmentException(EquipmentException.Kind.FORBIDDEN, "Pôle non autorisé.");
    }
    if (search.archived()) actor.requireDirector();
    return store.search(search, actor);
  }

  @Transactional(readOnly = true)
  public Equipment get(long id, EquipmentActor actor) {
    actor.requireRead();
    Equipment item = store.find(id).orElseThrow(EquipmentService::notFound);
    if (!actor.canRead(item.details().pole())
        || (item.archived() && !actor.roles().contains("DIRECTEUR"))) {
      throw notFound();
    }
    return item;
  }

  public Equipment create(EquipmentDetails details, UUID requestKey, EquipmentActor actor) {
    actor.requireWrite(details.pole());
    return store.create(details, requestKey, actor.subject());
  }

  public Equipment update(long id, EquipmentDetails details, long version, EquipmentActor actor) {
    actor.requireWrite(details.pole());
    Equipment existing = get(id, actor);
    actor.requireWrite(existing.details().pole());
    existing.requireUpdate(details, version);
    return store.update(existing, details, actor.subject());
  }

  public void archive(long id, long version, EquipmentActor actor) {
    actor.requireDirector();
    Equipment existing = get(id, actor);
    existing.requireArchive(version);
    store.archive(existing, actor.subject());
  }

  @Transactional(readOnly = true)
  public List<EquipmentStore.Reference> references(
      EquipmentStore.Catalog catalog, EquipmentActor actor, int page, int size) {
    actor.requireRead();
    var bounds = new EquipmentSearch("", null, null, null, page, size, false);
    return store.references(catalog, actor, bounds.page(), bounds.size());
  }

  public EquipmentStore.Reference addReference(
      EquipmentStore.Catalog catalog, String code, String name, EquipmentActor actor) {
    actor.requireDirector();
    return store.addReference(
        catalog,
        EquipmentDetails.code(code, catalog == EquipmentStore.Catalog.POLES ? 10 : 20),
        EquipmentDetails.required(name, 120),
        actor.subject());
  }

  private static EquipmentException notFound() {
    return new EquipmentException(EquipmentException.Kind.NOT_FOUND, "Équipement introuvable.");
  }
}
