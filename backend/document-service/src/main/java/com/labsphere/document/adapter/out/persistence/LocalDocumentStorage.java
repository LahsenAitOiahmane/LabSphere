package com.labsphere.document.adapter.out.persistence;

import com.labsphere.document.application.DocumentStorage;
import com.labsphere.document.domain.DocumentException;
import com.labsphere.document.domain.DocumentFile;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Operator-selected persistent root; user filenames never become filesystem paths. */
@Component
public final class LocalDocumentStorage implements DocumentStorage {
  private final Path root;

  public LocalDocumentStorage(
      @Value("${DOCUMENT_STORAGE_DIR:.labsphere-local/documents}") String directory) {
    try {
      root = Files.createDirectories(Path.of(directory).toAbsolutePath().normalize()).toRealPath();
    } catch (IOException error) {
      throw new IllegalStateException("Document storage cannot be initialized", error);
    }
  }

  private Path path(String key) {
    try {
      return root.resolve(UUID.fromString(key).toString());
    } catch (IllegalArgumentException error) {
      throw new DocumentException(
          DocumentException.Kind.UNAVAILABLE, "Référence de stockage invalide.");
    }
  }

  @Override
  public String put(byte[] bytes) {
    String key = UUID.randomUUID().toString();
    Path temporary = null;
    try {
      temporary = Files.createTempFile(root, "upload-", ".tmp");
      Files.write(temporary, bytes);
      Files.move(temporary, path(key), StandardCopyOption.ATOMIC_MOVE);
      return key;
    } catch (IOException error) {
      throw new DocumentException(
          DocumentException.Kind.UNAVAILABLE, "Stockage temporairement indisponible.");
    } finally {
      if (temporary != null)
        try {
          Files.deleteIfExists(temporary);
        } catch (IOException ignored) {
          /* harmless temporary orphan, reported by storage reconciliation */
        }
    }
  }

  @Override
  public byte[] read(String key) {
    Path file = path(key);
    try {
      if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)
          || Files.size(file) > DocumentFile.MAX_BYTES)
        throw new IOException("Missing or invalid object");
      return Files.readAllBytes(file);
    } catch (IOException error) {
      throw new DocumentException(
          DocumentException.Kind.UNAVAILABLE, "Objet documentaire indisponible.");
    }
  }

  @Override
  public void discard(String key) {
    try {
      Files.deleteIfExists(path(key));
    } catch (IOException error) {
      throw new DocumentException(
          DocumentException.Kind.UNAVAILABLE, "Nettoyage documentaire à reprendre.");
    }
  }
}
