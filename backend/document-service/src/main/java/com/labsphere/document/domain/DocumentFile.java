package com.labsphere.document.domain;

import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;

/** Content is bounded and checked independently of the caller's MIME declaration. */
@SuppressFBWarnings(
    value = {"EI_EXPOSE_REP", "EI_EXPOSE_REP2"},
    justification =
        "File bytes are owned by one upload/download use case and never cached globally.")
public record DocumentFile(String name, String contentType, byte[] bytes, String sha256) {
  public static final int MAX_BYTES = 10 * 1024 * 1024;

  public static DocumentFile validate(String name, String type, byte[] content) {
    if (name == null
        || name.isBlank()
        || name.length() > 180
        || name.contains("..")
        || name.contains("/")
        || name.contains("\\")
        || name.matches(".*\\p{Cntrl}.*")) {
      throw DocumentException.invalid("Nom de fichier invalide.");
    }
    if (content == null || content.length == 0 || content.length > MAX_BYTES) {
      throw DocumentException.invalid("Fichier vide ou supérieur à 10 Mio.");
    }
    String mime = type == null ? "" : type.toLowerCase(java.util.Locale.ROOT);
    String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
    Map<String, String> types =
        Map.of(
            "pdf",
            "application/pdf",
            "png",
            "image/png",
            "jpg",
            "image/jpeg",
            "jpeg",
            "image/jpeg",
            "txt",
            "text/plain");
    if (!mime.equals(types.get(extension)))
      throw DocumentException.invalid("Type de fichier non autorisé.");
    boolean valid =
        switch (mime) {
          case "application/pdf" -> starts(content, "%PDF-".getBytes(StandardCharsets.US_ASCII));
          case "image/png" -> starts(content, new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10});
          case "image/jpeg" -> starts(content, new byte[] {(byte) 255, (byte) 216, (byte) 255});
          case "text/plain" -> new String(content, StandardCharsets.UTF_8).indexOf('\0') < 0;
          default -> false;
        };
    if (!valid) throw DocumentException.invalid("Le contenu ne correspond pas au type annoncé.");
    return new DocumentFile(name.strip(), mime, content.clone(), hash(content));
  }

  private static boolean starts(byte[] value, byte[] prefix) {
    if (value.length < prefix.length) return false;
    for (int i = 0; i < prefix.length; i++) if (value[i] != prefix[i]) return false;
    return true;
  }

  public static String hash(byte[] content) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
    } catch (NoSuchAlgorithmException error) {
      throw new IllegalStateException("SHA-256 unavailable", error);
    }
  }
}
