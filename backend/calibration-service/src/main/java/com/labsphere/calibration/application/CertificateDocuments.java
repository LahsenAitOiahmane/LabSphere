package com.labsphere.calibration.application;

/** Verification port; no database access to document-service. */
public interface CertificateDocuments {
  record Proof(long documentId, int version, String sha256) {
    public Proof {
      if (documentId <= 0 || version < 1 || sha256 == null || !sha256.matches("[0-9a-f]{64}"))
        throw new IllegalArgumentException("Invalid certificate proof");
    }
  }

  Proof verify(long documentId, long equipmentId, String pole);
}
