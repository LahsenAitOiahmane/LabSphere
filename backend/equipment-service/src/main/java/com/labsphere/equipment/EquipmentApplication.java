package com.labsphere.equipment;

import com.labsphere.platform.security.PlatformSecurityConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(PlatformSecurityConfiguration.class)
public class EquipmentApplication {
  public static void main(String[] args) {
    SpringApplication.run(EquipmentApplication.class, args);
  }
}
