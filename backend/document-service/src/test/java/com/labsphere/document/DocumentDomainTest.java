package com.labsphere.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.document.adapter.out.persistence.LocalDocumentStorage;
import com.labsphere.document.application.DocumentActor;
import com.labsphere.document.domain.DocumentException;
import com.labsphere.document.domain.DocumentFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class DocumentDomainTest {
  @TempDir Path directory;

  @Test
  void allowedSignaturesAndHashAreChecked() {
    for (var file :
        java.util.List.of(
            DocumentFile.validate("x.txt", "text/plain", "text".getBytes(StandardCharsets.UTF_8)),
            DocumentFile.validate(
                "x.pdf", "application/pdf", "%PDF-1.7".getBytes(StandardCharsets.US_ASCII)),
            DocumentFile.validate(
                "x.png", "image/png", new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10}),
            DocumentFile.validate(
                "x.jpg", "image/jpeg", new byte[] {(byte) 255, (byte) 216, (byte) 255}))) {
      assertThat(file.sha256()).hasSize(64);
      assertThat(file.bytes()).isNotEmpty();
    }
    assertThatThrownBy(() -> DocumentFile.validate("x.txt", "text/plain", new byte[] {0}))
        .isInstanceOf(DocumentException.class);
    assertThatThrownBy(() -> DocumentFile.validate("x.pdf", null, new byte[] {1}))
        .isInstanceOf(DocumentException.class);
    assertThatThrownBy(
            () ->
                DocumentFile.validate(
                    "x.pdf", "application/pdf", new byte[DocumentFile.MAX_BYTES + 1]))
        .isInstanceOf(DocumentException.class);
  }

  @Test
  void filesystemKeysAreOpaqueAndMissingObjectsFailClosed() throws Exception {
    var storage = new LocalDocumentStorage(directory.toString());
    String key = storage.put(new byte[] {1, 2});
    assertThat(storage.read(key)).containsExactly(1, 2);
    storage.discard(key);
    assertThatThrownBy(() -> storage.read(key)).isInstanceOf(DocumentException.class);
    assertThatThrownBy(() -> storage.read("../private")).isInstanceOf(DocumentException.class);
    Path ordinary = Files.createFile(directory.resolve("not-a-directory"));
    assertThatThrownBy(() -> new LocalDocumentStorage(ordinary.toString()))
        .isInstanceOf(IllegalStateException.class);
  }

  @Test
  void rolesAndPolesFailClosed() {
    new DocumentActor("d", Set.of("DIRECTEUR"), Set.of()).requireWrite("CHIM");
    new DocumentActor("q", Set.of("QUALITE"), Set.of()).requireWrite("CHIM");
    new DocumentActor("t", Set.of("TECHNICIEN"), Set.of("CHIM")).requireWrite("CHIM");
    assertThatThrownBy(() -> new DocumentActor("", Set.of(), Set.of()))
        .isInstanceOf(DocumentException.class);
    assertThatThrownBy(() -> new DocumentActor("x", Set.of(), Set.of()).requireRead())
        .isInstanceOf(DocumentException.class);
    assertThatThrownBy(
            () ->
                new DocumentActor("x", Set.of("UTILISATEUR"), Set.of("CHIM")).requireWrite("CHIM"))
        .isInstanceOf(DocumentException.class);
  }
}
