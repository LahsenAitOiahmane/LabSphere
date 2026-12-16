package com.labsphere.document.adapter.in.web;

import com.labsphere.document.application.DocumentActor;
import com.labsphere.document.application.DocumentService;
import com.labsphere.document.domain.DocumentEntry;
import com.labsphere.document.domain.DocumentException;
import com.labsphere.document.domain.DocumentFile;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/documents")
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class DocumentController {
  private final DocumentService service;

  public DocumentController(DocumentService service) {
    this.service = service;
  }

  @GetMapping
  public Object search(
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "") String category,
      @RequestParam(required = false) Long equipmentId,
      @RequestParam(defaultValue = "false") boolean archived,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "20") int size,
      JwtAuthenticationToken jwt) {
    return service.search(q, category, equipmentId, archived, page, size, actor(jwt));
  }

  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<DocumentEntry> create(
      @RequestPart MultipartFile file,
      @RequestParam String category,
      @RequestParam String pole,
      @RequestParam(required = false) Long equipmentId,
      @RequestHeader("Idempotency-Key") UUID key,
      JwtAuthenticationToken jwt)
      throws IOException {
    var entry = service.create(file(file), category, pole, equipmentId, key, actor(jwt));
    return ResponseEntity.created(URI.create("/api/v1/documents/" + entry.id()))
        .eTag(Long.toString(entry.revision()))
        .body(entry);
  }

  @GetMapping("/{id}")
  public ResponseEntity<DocumentEntry> get(@PathVariable long id, JwtAuthenticationToken jwt) {
    var entry = service.get(id, actor(jwt));
    return ResponseEntity.ok().eTag(Long.toString(entry.revision())).body(entry);
  }

  @GetMapping("/{id}/versions")
  public Object versions(@PathVariable long id, JwtAuthenticationToken jwt) {
    return service.versions(id, actor(jwt));
  }

  @PostMapping(value = "/{id}/versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<DocumentEntry> version(
      @PathVariable long id,
      @RequestPart MultipartFile file,
      @RequestHeader("If-Match") String revision,
      JwtAuthenticationToken jwt)
      throws IOException {
    var entry = service.version(id, revision(revision), file(file), actor(jwt));
    return ResponseEntity.ok().eTag(Long.toString(entry.revision())).body(entry);
  }

  @PostMapping("/{id}/archive")
  public ResponseEntity<DocumentEntry> archive(
      @PathVariable long id,
      @RequestHeader("If-Match") String revision,
      JwtAuthenticationToken jwt) {
    var entry = service.archive(id, revision(revision), actor(jwt));
    return ResponseEntity.ok().eTag(Long.toString(entry.revision())).body(entry);
  }

  @GetMapping("/{id}/content")
  public ResponseEntity<byte[]> download(
      @PathVariable long id,
      @RequestParam(required = false) Integer version,
      JwtAuthenticationToken jwt) {
    var download = service.download(id, version, actor(jwt));
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(download.metadata().contentType()))
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename(download.metadata().name(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .header("X-Content-SHA256", download.metadata().sha256())
        .header("X-Content-Type-Options", "nosniff")
        .header("Cache-Control", "no-store")
        .contentLength(download.bytes().length)
        .body(download.bytes());
  }

  private static DocumentFile file(MultipartFile file) throws IOException {
    return DocumentFile.validate(
        file.getOriginalFilename(), file.getContentType(), file.getBytes());
  }

  static long revision(String value) {
    if (value == null || !value.matches("\"[0-9]{1,18}\""))
      throw DocumentException.invalid("If-Match doit contenir l’ETag numérique.");
    return Long.parseLong(value.substring(1, value.length() - 1));
  }

  static DocumentActor actor(JwtAuthenticationToken jwt) {
    Set<String> roles =
        jwt.getAuthorities().stream()
            .map(x -> x.getAuthority())
            .filter(x -> x.startsWith("ROLE_"))
            .map(x -> x.substring(5))
            .collect(Collectors.toSet());
    Object claim = jwt.getToken().getClaim("pole_codes");
    Set<String> poles =
        claim instanceof Collection<?> values
            ? values.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .filter(x -> x.matches("[A-Z0-9]{1,10}"))
                .collect(Collectors.toSet())
            : Set.of();
    return new DocumentActor(jwt.getToken().getSubject(), roles, poles);
  }
}
