package com.labsphere.gateway;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartHttpServletRequest;
import org.springframework.web.multipart.MultipartResolver;

/**
 * The gateway relays request bodies byte for byte (document uploads included) and never parses
 * them. Spring's default multipart resolver would read and size-check the upload itself (1 MB by
 * default) before the relay sees it, so it is replaced, whatever the configuration says.
 */
@Configuration(proxyBeanMethods = false)
public class RawBodyConfiguration {
  @Bean(name = "multipartResolver")
  MultipartResolver multipartResolver() {
    return new MultipartResolver() {
      @Override
      public boolean isMultipart(HttpServletRequest request) {
        return false;
      }

      @Override
      public MultipartHttpServletRequest resolveMultipart(HttpServletRequest request) {
        throw new MultipartException("The gateway does not parse multipart requests");
      }

      @Override
      public void cleanupMultipart(MultipartHttpServletRequest request) {
        // Nothing is ever parsed, so there is nothing to clean up.
      }
    };
  }
}
