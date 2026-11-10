package com.labsphere.maintenance.domain;

import java.time.LocalDate;

/** External maintenance provider (prestataire) and its contract reference. */
public record Provider(
    long id,
    String name,
    String contact,
    String email,
    String phone,
    String contractRef,
    LocalDate contractEnd,
    boolean active) {
  public Provider {
    name = Values.required(name, 150);
    contact = Values.optional(contact, 120);
    email = Values.optional(email, 160);
    phone = Values.optional(phone, 40);
    contractRef = Values.optional(contractRef, 80);
    if (email != null && !email.matches("[^@\\s]+@[^@\\s]+"))
      throw MaintenanceException.invalid("Adresse e-mail invalide.");
    if (phone != null && !phone.matches("[0-9+ ().-]{3,40}"))
      throw MaintenanceException.invalid("Téléphone invalide.");
  }
}
