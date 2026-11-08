package com.labsphere.calibration.application;

import com.labsphere.calibration.domain.CalibrationException;
import com.labsphere.calibration.domain.Standard;
import edu.umd.cs.findbugs.annotations.SuppressFBWarnings;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reference standards (étalons), shared by every pole. */
@Service
public class StandardService {
  private final CalibrationStore store;

  @SuppressFBWarnings(
      value = "EI_EXPOSE_REP2",
      justification = "Spring-managed collaborators are intentionally shared, never exposed.")
  public StandardService(CalibrationStore store) {
    this.store = store;
  }

  @Transactional(readOnly = true)
  public List<Standard> list(int page, int size, CalibrationActor actor) {
    actor.requireRead();
    Searches.paging(page, size);
    return store.standards(page, size);
  }

  @Transactional(readOnly = true)
  public Standard get(long id, CalibrationActor actor) {
    actor.requireRead();
    return store
        .findStandard(id)
        .orElseThrow(
            () ->
                new CalibrationException(
                    CalibrationException.Kind.NOT_FOUND, "Étalon introuvable."));
  }

  @Transactional
  public Standard create(Standard standard, CalibrationActor actor) {
    actor.requireStandardsAdmin();
    return store.createStandard(standard, actor.subject());
  }
}
