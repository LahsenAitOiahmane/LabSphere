package com.labsphere.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartHttpServletRequest;
import org.springframework.web.multipart.MultipartException;

class RawBodyConfigurationTest {
  @Test
  void neverTreatsARequestAsMultipartOrParsesIt() {
    var resolver = new RawBodyConfiguration().multipartResolver();
    var upload = new MockHttpServletRequest("POST", "/api/v1/documents");
    upload.setContentType("multipart/form-data; boundary=x");
    upload.setContent("--x\r\n".getBytes(StandardCharsets.US_ASCII));

    assertThat(resolver.isMultipart(upload)).isFalse();
    assertThatThrownBy(() -> resolver.resolveMultipart(upload))
        .isInstanceOf(MultipartException.class);
    resolver.cleanupMultipart(new MockMultipartHttpServletRequest());
    // The raw body is still entirely available to the relay.
    assertThat(upload.getContentAsByteArray()).hasSize(5);
  }
}
