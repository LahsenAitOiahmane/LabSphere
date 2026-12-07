package com.labsphere.calibration.application;

import com.labsphere.calibration.application.EquipmentDirectory.EquipmentRef;
import com.labsphere.calibration.application.Searches.CalibrationSearch;
import com.labsphere.calibration.domain.Calibration;
import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.CalibrationPlan;
import com.labsphere.calibration.domain.CalibrationStatus;
import com.labsphere.calibration.domain.Conformity;
import com.labsphere.calibration.domain.Measure;
import com.labsphere.calibration.domain.NonConformity;
import com.labsphere.calibration.domain.Standard;
import com.labsphere.calibration.domain.Values;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Calibration records, measures and Quality's signed decision (SCRUM-85/86). */
@Service
public class CalibrationService {
  private final CalibrationStore store;
  private final EquipmentDirectory equipment;
  private final TransactionTemplate transactions;
  private final StatusService status;
  private final Clock clock;
  private final CertificateRegistry certificates;

  /** Result of re-hashing a decided calibration against its stored signature. */
  public record SignatureCheck(String code, String signatureHash, boolean valid) {}

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public CalibrationService(
      CalibrationStore store,
      EquipmentDirectory equipment,
      TransactionTemplate transactions,
      StatusService status,
      Clock clock,
      CertificateRegistry certificates) {
    this.store = store;
    this.equipment = equipment;
    this.transactions = transactions;
    this.status = status;
    this.clock = clock;
    this.certificates = certificates;
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public CalibrationPage<Calibration> search(CalibrationSearch search, CalibrationActor actor) {
    actor.requireRead();
    if (search.pole() != null && !actor.canRead(search.pole())) CalibrationActor.deny();
    return store.searchCalibrations(search, actor);
  }

  @Transactional(readOnly = true)
  public Calibration get(long id, CalibrationActor actor) {
    actor.requireRead();
    Calibration item = store.findCalibration(id).orElseThrow(CalibrationService::notFound);
    if (!actor.canRead(item.pole())) throw notFound();
    return item;
  }

  /** Opens a draft. A plan supplies type and standard; the standard must be valid that day. */
  public Calibration create(
      long equipmentId, CalibrationStore.Draft request, CalibrationActor actor) {
    actor.requireRead();
    LocalDate date = request.calibrationDate();
    if (date == null || date.isAfter(LocalDate.now(clock)))
      throw CalibrationException.invalid("Date d’étalonnage obligatoire et non future.");
    EquipmentRef target = PlanService.requireEquipment(equipment, equipmentId);
    actor.requireOperate(target.pole());
    return Objects.requireNonNull(
        transactions.execute(
            tx -> {
              Long standardId = request.standardId();
              String type = request.calibrationType();
              if (request.planId() != null) {
                CalibrationPlan plan =
                    store
                        .findPlan(request.planId())
                        .filter(CalibrationPlan::active)
                        .filter(found -> found.equipmentId() == target.id())
                        .orElseThrow(
                            () ->
                                CalibrationException.invalid(
                                    "Plan absent ou d’un autre équipement."));
                type = plan.details().calibrationType();
                if (standardId == null) standardId = plan.details().standardId();
              }
              Standard standard = PlanService.requireActiveStandard(store, standardId);
              if (standard != null) standard.requireUsableOn(date);
              var draft =
                  new CalibrationStore.Draft(
                      request.planId(),
                      standardId,
                      Values.code(type, 20),
                      date,
                      Values.optional(request.remarks(), 4000));
              return store.createCalibration(draft, target, actor.subject());
            }));
  }

  @Transactional
  public Calibration recordMeasures(
      long id,
      List<Measure> measures,
      BigDecimal globalUncertainty,
      long version,
      CalibrationActor actor) {
    Calibration current = get(id, actor);
    actor.requireOperate(current.pole());
    Calibration next = current.recordMeasures(measures, globalUncertainty, version);
    return store.saveMeasures(current, next, measures, actor.subject());
  }

  @Transactional
  public Calibration submit(long id, long certificateId, long version, CalibrationActor actor) {
    Calibration current = get(id, actor);
    actor.requireOperate(current.pole());
    var submitted = current.submit(certificateId, version);
    certificates.bind(current, certificateId);
    return store.transition(current, submitted, actor.subject());
  }

  /**
   * Quality's decision. VALIDE reschedules the plan; NON_CONFORME opens a major non-conformity
   * automatically. The equipment's traffic light is recomputed in the same transaction.
   */
  @Transactional
  public Calibration decide(long id, Conformity decision, long version, CalibrationActor actor) {
    Calibration current = get(id, actor);
    actor.requireQuality();
    List<Measure> measures = store.measures(id);
    CalibrationPlan plan =
        current.planId() == null ? null : store.findPlan(current.planId()).orElse(null);
    Integer periodicity = plan == null ? null : plan.details().periodicityDays();
    Calibration decided =
        current.decide(decision, actor.subject(), clock.instant(), measures, periodicity, version);
    Calibration stored = store.transition(current, decided, actor.subject());
    if (stored.status() == CalibrationStatus.VALIDE
        && plan != null
        && plan.active()
        && stored.nextDate() != null) {
      store.updatePlan(
          plan, plan.details().rescheduledTo(stored.nextDate()), true, actor.subject());
    }
    if (stored.status() == CalibrationStatus.NON_CONFORME) {
      long outOfTolerance = measures.stream().filter(m -> !m.conforming()).count();
      store.openNonConformity(
          new NonConformity.Opening(
              stored.equipmentId(),
              stored.id(),
              null,
              NonConformity.Origin.ETALONNAGE,
              NonConformity.Gravity.MAJEURE,
              "Étalonnage "
                  + stored.code()
                  + " non conforme : "
                  + outOfTolerance
                  + " mesure(s) hors tolérance."),
          stored.equipmentCode(),
          stored.pole(),
          actor.subject());
    }
    status.recompute(stored.equipmentId(), stored.pole(), actor.subject());
    return stored;
  }

  @Transactional(readOnly = true)
  public List<Measure> measures(long id, CalibrationActor actor) {
    return store.measures(get(id, actor).id());
  }

  @Transactional(readOnly = true)
  public SignatureCheck verifySignature(long id, CalibrationActor actor) {
    Calibration item = get(id, actor);
    if (item.signatureHash() == null)
      throw new CalibrationException(
          CalibrationException.Kind.INVALID_TRANSITION, "L’étalonnage n’est pas encore signé.");
    return new SignatureCheck(
        item.code(),
        item.signatureHash(),
        item.signatureMatches(store.measures(id)) && certificates.find(id).isPresent());
  }

  @Transactional(readOnly = true)
  public CertificateDocuments.Proof certificate(long id, CalibrationActor actor) {
    get(id, actor);
    return certificates
        .find(id)
        .orElseThrow(() -> CalibrationException.invalid("Aucun certificat vérifié n’est lié."));
  }

  private static CalibrationException notFound() {
    return new CalibrationException(CalibrationException.Kind.NOT_FOUND, "Étalonnage introuvable.");
  }
}
