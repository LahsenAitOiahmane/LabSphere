package com.labsphere.stock.configuration;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class StockConfiguration {
  /** Laboratory dates (expiry dates) follow the CAC timezone; instants stay UTC. */
  @Bean
  Clock clock(@Value("${labsphere.stock.zone:Africa/Casablanca}") String zone) {
    return Clock.system(ZoneId.of(zone));
  }
}
