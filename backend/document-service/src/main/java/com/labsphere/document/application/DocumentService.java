package com.labsphere.document.application;

import com.labsphere.document.adapter.out.persistence.JdbcDocumentStore;
import com.labsphere.document.domain.DocumentEntry;
import com.labsphere.document.domain.DocumentException;
import com.labsphere.document.domain.DocumentFile;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class DocumentService {
  private static final Set<String> CATEGORIES =
      Set.of("CERTIFICAT", "MANUEL", "FACTURE", "FDS", "RAPPORT", "AUTRE");
  private final JdbcDocumentStore store;
  private final DocumentStorage storage;
  private final EquipmentDirectory equipment;

  public DocumentService(
      JdbcDocumentStore store, DocumentStorage storage, EquipmentDirectory equipment) {
    this.store = store;
    this.storage = storage;
    this.equipment = equipment;
  }

  @Transactional(readOnly = true)
  public DocumentEntry get(long id, DocumentActor actor) {
    actor.requireRead();
    return scoped(id, actor, false);
  }

  @Transactional(readOnly = true)
  public JdbcDocumentStore.Page search(
      String q,
      String category,
      Long equipmentId,
      boolean archived,
      int page,
      int size,
      DocumentActor actor) {
    actor.requireRead();
    if (page < 1
        || page > 1000000
        || size < 1
        || size > 100
        || q.length() > 180
        || (!category.isEmpty() && !CATEGORIES.contains(category)))
      throw DocumentException.invalid("Filtres ou pagination invalides.");
    return store.search(q, category, equipmentId, archived, page, size, actor);
  }

  @Transactional
  public DocumentEntry create(
      DocumentFile file,
      String category,
      String pole,
      Long equipmentId,
      UUID key,
      DocumentActor actor) {
    actor.requireRead();
    if (!CATEGORIES.contains(category)
        || pole == null
        || !pole.matches("[A-Z0-9]{1,10}")
        || (equipmentId != null && equipmentId <= 0))
      throw DocumentException.invalid("Métadonnées invalides.");
    actor.requireWrite(pole);
    if (equipmentId != null) {
      var target = equipment.find(equipmentId).filter(e -> !e.archived() && e.pole().equals(pole));
      if (target.isEmpty())
        throw new DocumentException(
            DocumentException.Kind.NOT_FOUND, "Équipement absent ou d’un autre pôle.");
    }
    String fingerprint =
        DocumentFile.hash(
            (file.sha256()
                    + "\n"
                    + file.name()
                    + "\n"
                    + file.contentType()
                    + "\n"
                    + category
                    + "\n"
                    + pole
                    + "\n"
                    + equipmentId
                    + "\n"
                    + actor.subject())
                .getBytes(StandardCharsets.UTF_8));
    store.lockKey(key);
    var replay = store.replay(key, fingerprint);
    if (replay.isPresent()) return scoped(replay.get(), actor, false);
    long id = store.create(file, category, pole, equipmentId, actor, key, fingerprint);
    store.addVersion(id, 1, put(file), file, actor.subject());
    DocumentEntry result = scoped(id, actor, false);
    store.audit(id, "CREATE", null, result, actor.subject());
    return result;
  }

  @Transactional
  public DocumentEntry version(long id, long revision, DocumentFile file, DocumentActor actor) {
    DocumentEntry before = scoped(id, actor, true);
    actor.requireWrite(before.pole());
    writable(before, revision);
    store.addVersion(id, before.version() + 1, put(file), file, actor.subject());
    store.advance(id, file);
    DocumentEntry after = scoped(id, actor, false);
    store.audit(id, "VERSION", before, after, actor.subject());
    return after;
  }

  @Transactional
  public DocumentEntry archive(long id, long revision, DocumentActor actor) {
    DocumentEntry before = scoped(id, actor, true);
    actor.requireWrite(before.pole());
    writable(before, revision);
    store.archive(id);
    DocumentEntry after = scoped(id, actor, false);
    store.audit(id, "ARCHIVE", before, after, actor.subject());
    return after;
  }

  public record Version(
      int version,
      String name,
      String contentType,
      long size,
      String sha256,
      String uploadedBy,
      java.time.Instant createdAt) {}

  @Transactional(readOnly = true)
  public List<Version> versions(long id, DocumentActor actor) {
    get(id, actor);
    return store.versions(id).stream()
        .map(
            v ->
                new Version(
                    v.version(),
                    v.name(),
                    v.contentType(),
                    v.size(),
                    v.sha256(),
                    v.uploadedBy(),
                    v.createdAt()))
        .toList();
  }

  public record Download(Version metadata, byte[] bytes) {}

  @Transactional(readOnly = true)
  @SuppressFBWarnings(
      value = {"EI_EXPOSE_REP", "EI_EXPOSE_REP2"},
      justification = "Download owns its per-request bytes.")
  public Download download(long id, Integer version, DocumentActor actor) {
    DocumentEntry entry = get(id, actor);
    var item =
        store.versions(id).stream()
            .filter(v -> v.version() == (version == null ? entry.version() : version))
            .findFirst()
            .orElseThrow(DocumentService::missing);
    byte[] bytes = storage.read(item.storageKey());
    if (bytes.length != item.size() || !DocumentFile.hash(bytes).equals(item.sha256()))
      throw new DocumentException(
          DocumentException.Kind.UNAVAILABLE, "Intégrité documentaire non vérifiée.");
    return new Download(
        new Version(
            item.version(),
            item.name(),
            item.contentType(),
            item.size(),
            item.sha256(),
            item.uploadedBy(),
            item.createdAt()),
        bytes);
  }

  private DocumentEntry scoped(long id, DocumentActor actor, boolean lock) {
    actor.requireRead();
    DocumentEntry found = store.find(id, lock).orElseThrow(DocumentService::missing);
    if (!actor.canRead(found.pole())) throw missing();
    return found;
  }

  private static void writable(DocumentEntry entry, long revision) {
    if (entry.archived() || entry.revision() != revision)
      throw new DocumentException(
          DocumentException.Kind.CONFLICT,
          "Document archivé ou version modifiée; rechargez la fiche.");
  }

  private String put(DocumentFile file) {
    String key = storage.put(file.bytes());
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            if (status != STATUS_COMMITTED)
              try {
                storage.discard(key);
              } catch (DocumentException failure) {
                org.slf4j.LoggerFactory.getLogger(DocumentService.class)
                    .warn("Uncommitted document object requires reconciliation");
              }
          }
        });
    return key;
  }

  private static DocumentException missing() {
    return new DocumentException(DocumentException.Kind.NOT_FOUND, "Document introuvable.");
  }
}
