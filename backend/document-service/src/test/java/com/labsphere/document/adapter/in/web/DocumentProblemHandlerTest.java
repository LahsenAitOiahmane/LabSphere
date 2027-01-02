package com.labsphere.document.adapter.in.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;

/** MockMvc never parses a real multipart body, so the two container errors are thrown here. */
class DocumentProblemHandlerTest {
  @RestController
  static class FailingUploads {
    @PostMapping("/malformed")
    void malformed() {
      throw new MultipartException("Stream ended unexpectedly");
    }

    @PostMapping("/too-large")
    void tooLarge() {
      throw new MaxUploadSizeExceededException(10);
    }
  }

  private final MockMvc mvc =
      MockMvcBuilders.standaloneSetup(new FailingUploads())
          .setControllerAdvice(new DocumentProblemHandler())
          .build();

  @Test
  void aMalformedUploadIsAClientErrorWithoutInternalDetail() throws Exception {
    mvc.perform(post("/malformed"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
        .andExpect(jsonPath("$.detail").value("Requête invalide."));
  }

  @Test
  void anOversizedUploadSaysSo() throws Exception {
    mvc.perform(post("/too-large"))
        .andExpect(status().isContentTooLarge())
        .andExpect(jsonPath("$.code").value("FILE_TOO_LARGE"));
  }
}
