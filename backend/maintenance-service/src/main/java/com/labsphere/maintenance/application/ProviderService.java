package com.labsphere.maintenance.application;

import com.labsphere.maintenance.domain.MaintenanceException;
import com.labsphere.maintenance.domain.Provider;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProviderService {
  private final MaintenanceStore store;

  public ProviderService(MaintenanceStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true)
  public List<Provider> list(int page, int size, MaintenanceActor actor) {
    actor.requireRead();
    Searches.requirePaging(page, size);
    return store.providers(page, size);
  }

  @Transactional(readOnly = true)
  public Provider get(long id, MaintenanceActor actor) {
    actor.requireRead();
    return store
        .findProvider(id)
        .orElseThrow(
            () ->
                new MaintenanceException(
                    MaintenanceException.Kind.NOT_FOUND, "Prestataire introuvable."));
  }

  @Transactional
  public Provider create(Provider provider, MaintenanceActor actor) {
    actor.requireProviderAdmin();
    return store.createProvider(provider, actor.subject());
  }
}
