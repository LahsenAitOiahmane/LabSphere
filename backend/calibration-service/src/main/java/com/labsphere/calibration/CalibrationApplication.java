package com.labsphere.calibration;

import com.labsphere.platform.security.PlatformSecurityConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(PlatformSecurityConfiguration.class)
public class CalibrationApplication {
  public static void main(String[] args) {
    SpringApplication.run(CalibrationApplication.class, args);
  }
}
