package com.labsphere.maintenance.configuration;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class MaintenanceConfiguration {
  /** Laboratory dates (deadlines, plan cycles) follow the CAC timezone; instants stay UTC. */
  @Bean
  Clock clock(@Value("${labsphere.maintenance.zone:Africa/Casablanca}") String zone) {
    return Clock.system(ZoneId.of(zone));
  }
}
