package com.labsphere.calibration.application;

import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationException;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@SuppressFBWarnings(value = "EI_EXPOSE_REP2", justification = "Spring-managed collaborators.")
public class CertificateRegistry {
  private final JdbcTemplate jdbc;
  private final CertificateDocuments documents;

  public CertificateRegistry(JdbcTemplate jdbc, CertificateDocuments documents) {
    this.jdbc = jdbc;
    this.documents = documents;
  }

  @Transactional
  public CertificateDocuments.Proof bind(Calibration calibration, long documentId) {
    CertificateDocuments.Proof proof =
        documents.verify(documentId, calibration.equipmentId(), calibration.pole());
    var existing = find(calibration.id());
    if (existing.isPresent()) {
      if (!existing.get().equals(proof))
        throw CalibrationException.conflict("Le certificat lié est déjà figé.");
      return existing.get();
    }
    jdbc.update(
        "INSERT INTO calibration.certificate_bindings(calibration_id,document_id,document_version,sha256) VALUES(?,?,?,?)",
        calibration.id(),
        proof.documentId(),
        proof.version(),
        proof.sha256());
    return proof;
  }

  @Transactional(readOnly = true)
  public Optional<CertificateDocuments.Proof> find(long id) {
    return jdbc
        .query(
            "SELECT document_id,document_version,sha256 FROM calibration.certificate_bindings WHERE calibration_id=?",
            (rs, n) -> new CertificateDocuments.Proof(rs.getLong(1), rs.getInt(2), rs.getString(3)),
            id)
        .stream()
        .findFirst();
  }
}
