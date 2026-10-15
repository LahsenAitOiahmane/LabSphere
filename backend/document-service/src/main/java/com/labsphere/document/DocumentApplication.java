package com.labsphere.document;

import com.labsphere.platform.security.PlatformSecurityConfiguration;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(PlatformSecurityConfiguration.class)
public class DocumentApplication {
  public static void main(String[] args) {
    SpringApplication.run(DocumentApplication.class, args);
  }
}
