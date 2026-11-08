package com.labsphere.calibration.configuration;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class CalibrationConfiguration {
  /**
   * Laboratory dates (deadlines, calibration due dates) follow the CAC timezone; instants stay UTC.
   */
  @Bean
  Clock clock(@Value("${labsphere.calibration.zone:Africa/Casablanca}") String zone) {
    return Clock.system(ZoneId.of(zone));
  }
}
