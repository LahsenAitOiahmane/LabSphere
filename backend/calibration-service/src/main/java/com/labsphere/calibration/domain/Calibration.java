package com.labsphere.calibration.domain;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;

/** Calibration aggregate (étalonnage). Each transition checks version and state. */
public record Calibration(
    long id,
    String code,
    long equipmentId,
    String equipmentCode,
    String pole,
    Long planId,
    Long standardId,
    String calibrationType,
    LocalDate calibrationDate,
    String operator,
    CalibrationStatus status,
    Conformity conformity,
    BigDecimal globalUncertainty,
    String decidedBy,
    Instant decidedAt,
    String signatureHash,
    LocalDate nextDate,
    Long certificateDocumentId,
    String remarks,
    long version,
    Instant createdAt,
    Instant updatedAt) {
  public static final int MAX_MEASURES = 200;

  /** Measures (re-)entered: the draft becomes SAISI. */
  public Calibration recordMeasures(
      List<Measure> measures, BigDecimal uncertainty, long expectedVersion) {
    requireVersion(expectedVersion);
    status.requireTransitionTo(CalibrationStatus.SAISI);
    if (measures == null || measures.isEmpty() || measures.size() > MAX_MEASURES)
      throw CalibrationException.invalid("Entre 1 et " + MAX_MEASURES + " mesures sont requises.");
    return with(
        CalibrationStatus.SAISI,
        Conformity.NON_EVALUE,
        Values.amount(uncertainty, Measure.SCALE, "99999999.999999"),
        null,
        null,
        null,
        null,
        certificateDocumentId);
  }

  /** Certificate attached: the calibration goes to Quality for decision. */
  public Calibration submit(long certificateId, long expectedVersion) {
    requireVersion(expectedVersion);
    if (status != CalibrationStatus.SAISI)
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION, "Saisissez les mesures avant l’envoi.");
    if (certificateId <= 0) throw CalibrationException.invalid("Certificat obligatoire.");
    return with(
        CalibrationStatus.EN_VALIDATION,
        Conformity.NON_EVALUE,
        globalUncertainty,
        null,
        null,
        null,
        null,
        certificateId);
  }

  /**
   * Quality's signed decision. A CONFORME decision is refused when any measure is out of tolerance;
   * the operator who measured can never sign.
   */
  public Calibration decide(
      Conformity decision,
      String decider,
      Instant at,
      List<Measure> measures,
      Integer periodicityDays,
      long expectedVersion) {
    requireVersion(expectedVersion);
    if (decision == null || decision == Conformity.NON_EVALUE)
      throw CalibrationException.invalid("Décision CONFORME ou NON_CONFORME attendue.");
    CalibrationStatus target =
        decision == Conformity.CONFORME ? CalibrationStatus.VALIDE : CalibrationStatus.NON_CONFORME;
    status.requireTransitionTo(target);
    String signer = Values.required(decider, 255);
    if (signer.equals(operator))
      throw new CalibrationException(
          CalibrationException.Kind.FORBIDDEN, "L’opérateur ne peut pas signer sa décision.");
    if (decision == Conformity.CONFORME && measures.stream().anyMatch(m -> !m.conforming()))
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION,
          "Une mesure est hors tolérance : la décision CONFORME est impossible.");
    LocalDate next =
        decision == Conformity.CONFORME && periodicityDays != null
            ? calibrationDate.plusDays(periodicityDays)
            : null;
    // Stored as timestamptz (microseconds): sign exactly what will be read back.
    Instant stamped = at.truncatedTo(ChronoUnit.MICROS);
    String hash = signature(decision, signer, stamped, measures, next);
    return with(
        target, decision, globalUncertainty, signer, stamped, hash, next, certificateDocumentId);
  }

  /** Recomputes the decision signature from the stored content (integrity check). */
  public boolean signatureMatches(List<Measure> measures) {
    return signatureHash != null
        && decidedAt != null
        && signatureHash.equals(signature(conformity, decidedBy, decidedAt, measures, nextDate));
  }

  private String signature(
      Conformity decision, String signer, Instant at, List<Measure> measures, LocalDate next) {
    StringBuilder canonical = new StringBuilder();
    canonical
        .append(code)
        .append('|')
        .append(equipmentId)
        .append('|')
        .append(calibrationDate)
        .append('|')
        .append(operator)
        .append('|')
        .append(standardId)
        .append('|')
        .append(certificateDocumentId)
        .append('|')
        .append(plain(globalUncertainty))
        .append('|')
        .append(decision)
        .append('|')
        .append(signer)
        .append('|')
        .append(at)
        .append('|')
        .append(next);
    for (Measure m : measures) {
      canonical
          .append('|')
          .append(m.parameter())
          .append(';')
          .append(plain(m.referenceValue()))
          .append(';')
          .append(plain(m.measuredValue()))
          .append(';')
          .append(plain(m.tolerance()))
          .append(';')
          .append(m.unit())
          .append(';')
          .append(plain(m.uncertainty()));
    }
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(canonical.toString().getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException error) {
      throw new IllegalStateException("SHA-256 unavailable", error);
    }
  }

  /** Scale-independent form so 1.5 and 1.500000 (as stored) sign identically. */
  private static String plain(BigDecimal value) {
    return value == null ? "null" : value.stripTrailingZeros().toPlainString();
  }

  private void requireVersion(long expectedVersion) {
    if (version != expectedVersion)
      throw CalibrationException.conflict("L’étalonnage a changé. Rechargez sa fiche.");
  }

  private Calibration with(
      CalibrationStatus nextStatus,
      Conformity nextConformity,
      BigDecimal uncertainty,
      String decider,
      Instant at,
      String hash,
      LocalDate next,
      Long certificate) {
    return new Calibration(
        id,
        code,
        equipmentId,
        equipmentCode,
        pole,
        planId,
        standardId,
        calibrationType,
        calibrationDate,
        operator,
        nextStatus,
        nextConformity,
        uncertainty,
        decider,
        at,
        hash,
        next,
        certificate,
        remarks,
        version,
        createdAt,
        updatedAt);
  }
}
