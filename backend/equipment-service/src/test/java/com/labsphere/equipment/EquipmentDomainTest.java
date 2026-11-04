package com.labsphere.equipment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.labsphere.equipment.application.EquipmentActor;
import com.labsphere.equipment.application.EquipmentSearch;
import com.labsphere.equipment.domain.Equipment;
import com.labsphere.equipment.domain.EquipmentDetails;
import com.labsphere.equipment.domain.EquipmentException;
import com.labsphere.equipment.domain.EquipmentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;

class EquipmentDomainTest {
  @Test
  void validatesMoneyDatesLengthsAndRequiredIdentity() {
    for (BigDecimal price :
        new BigDecimal[] {
          new BigDecimal("-1"), new BigDecimal("1.234"), new BigDecimal("10000000000")
        }) {
      assertThatThrownBy(() -> details("Appareil", price, null, null, null))
          .isInstanceOf(EquipmentException.class);
    }
    assertThat(details(" Appareil ", new BigDecimal("0.00"), null, null, null).name())
        .isEqualTo("Appareil");
    assertThat(
            details("Appareil", new BigDecimal("9999999999.99"), null, null, null).purchasePrice())
        .isEqualByComparingTo("9999999999.99");
    LocalDate date = LocalDate.of(2026, 1, 1);
    assertThatThrownBy(() -> details("Appareil", null, date, date.minusDays(1), null))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> details("Appareil", null, date, null, date.minusDays(1)))
        .isInstanceOf(EquipmentException.class);
    assertThat(details("Appareil", null, date, date, date).acquisitionDate()).isEqualTo(date);
    for (String name : new String[] {null, " ", "a".repeat(151)}) {
      assertThatThrownBy(() -> details(name, null, null, null, null))
          .isInstanceOf(EquipmentException.class);
    }
    assertThatThrownBy(() -> EquipmentDetails.code("CHIM-1", 10))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> EquipmentDetails.code("chim", 10))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(
            () ->
                new EquipmentDetails(
                    "A", "CHIM", "RAMAN", null, null, null, null, null, null, null, null, null,
                    null, null, null))
        .isInstanceOf(EquipmentException.class);
  }

  @Test
  void followsAllAllowedStateTransitionsAndProtectsReformedEquipment() {
    for (EquipmentStatus from : EquipmentStatus.values()) {
      for (EquipmentStatus to : EquipmentStatus.values()) {
        boolean allowed =
            from == to
                || from == EquipmentStatus.FONCTIONNEL
                    && Set.of(EquipmentStatus.EN_MAINTENANCE, EquipmentStatus.HORS_SERVICE)
                        .contains(to)
                || from == EquipmentStatus.EN_MAINTENANCE
                    && Set.of(EquipmentStatus.FONCTIONNEL, EquipmentStatus.HORS_SERVICE)
                        .contains(to)
                || from == EquipmentStatus.HORS_SERVICE
                    && Set.of(EquipmentStatus.FONCTIONNEL, EquipmentStatus.REFORME).contains(to);
        if (allowed) from.requireTransitionTo(to);
        else
          assertThatThrownBy(() -> from.requireTransitionTo(to))
              .isInstanceOf(EquipmentException.class);
      }
    }
  }

  @Test
  void rejectsImmutableIdentityChangesAndArchivedEdits() {
    var d = details("Appareil", null, null, null, null);
    var item = new Equipment(1, "CAC-CHIM-RAMAN-001", d, false, 0, Instant.EPOCH, Instant.EPOCH);
    var other =
        new EquipmentDetails(
            "A",
            "ELEC",
            "RAMAN",
            EquipmentStatus.FONCTIONNEL,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null);
    assertThatThrownBy(() -> item.requireUpdate(other, 0)).isInstanceOf(EquipmentException.class);
    var archived = new Equipment(1, item.code(), d, true, 0, Instant.EPOCH, Instant.EPOCH);
    assertThatThrownBy(() -> archived.requireUpdate(d, 0)).isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> archived.requireArchive(0)).isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> item.requireArchive(9)).isInstanceOf(EquipmentException.class);
  }

  @Test
  void enforcesScopesEvenWhenCalledOutsideHttpAndBoundsSearch() {
    assertThatThrownBy(() -> new EquipmentActor("", Set.of("DIRECTEUR"), Set.of()))
        .isInstanceOf(EquipmentException.class);
    var unknown = new EquipmentActor("user", Set.of("ADMIN"), Set.of("CHIM"));
    assertThatThrownBy(unknown::requireRead).isInstanceOf(EquipmentException.class);
    var user = new EquipmentActor("user", Set.of("UTILISATEUR"), Set.of("CHIM"));
    assertThatThrownBy(() -> user.requireWrite("CHIM")).isInstanceOf(EquipmentException.class);
    var manager = new EquipmentActor("manager", Set.of("RESPONSABLE_POLE"), Set.of("CHIM"));
    manager.requireWrite("CHIM");
    assertThatThrownBy(() -> manager.requireWrite("ELEC")).isInstanceOf(EquipmentException.class);
    assertThat(new EquipmentSearch(null, "", "", null, 1, 100, false).q()).isEmpty();
    assertThatThrownBy(() -> new EquipmentSearch("a".repeat(151), null, null, null, 1, 10, false))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> new EquipmentSearch("", null, null, null, 1000001, 10, false))
        .isInstanceOf(EquipmentException.class);
    assertThatThrownBy(() -> new EquipmentSearch("", null, null, null, 1, 0, false))
        .isInstanceOf(EquipmentException.class);
  }

  private EquipmentDetails details(
      String name,
      BigDecimal price,
      LocalDate acquired,
      LocalDate commissioned,
      LocalDate warranty) {
    return new EquipmentDetails(
        name,
        "CHIM",
        "RAMAN",
        EquipmentStatus.FONCTIONNEL,
        "Fabricant",
        "Modèle",
        "Série",
        acquired,
        commissioned,
        warranty,
        price,
        "Salle",
        "Fournisseur",
        "Scientifique",
        "Technicien");
  }
}
