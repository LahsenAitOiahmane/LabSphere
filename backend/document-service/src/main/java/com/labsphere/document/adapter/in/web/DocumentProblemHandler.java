package com.labsphere.document.adapter.in.web;

import com.labsphere.document.domain.DocumentException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;

@RestControllerAdvice
public class DocumentProblemHandler {
  @ExceptionHandler(DocumentException.class)
  ProblemDetail domain(DocumentException error, HttpServletRequest request) {
    HttpStatus status =
        switch (error.kind()) {
          case INVALID_INPUT -> HttpStatus.BAD_REQUEST;
          case NOT_FOUND -> HttpStatus.NOT_FOUND;
          case FORBIDDEN -> HttpStatus.FORBIDDEN;
          case CONFLICT -> HttpStatus.CONFLICT;
          case UNAVAILABLE -> HttpStatus.SERVICE_UNAVAILABLE;
        };
    return problem(status, error.kind().name(), error.getMessage(), request, Map.of());
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ProblemDetail validation(MethodArgumentNotValidException error, HttpServletRequest request) {
    Map<String, String> fields = new LinkedHashMap<>();
    error
        .getBindingResult()
        .getFieldErrors()
        .forEach(field -> fields.put(field.getField(), "Valeur invalide ou manquante."));
    return problem(
        HttpStatus.BAD_REQUEST,
        "INVALID_INPUT",
        "Vérifiez les champs du formulaire.",
        request,
        fields);
  }

  @ExceptionHandler({
    HttpMessageNotReadableException.class,
    ServletRequestBindingException.class,
    MethodArgumentTypeMismatchException.class,
    HandlerMethodValidationException.class,
    ConstraintViolationException.class,
    MultipartException.class
  })
  ProblemDetail malformed(Exception error, HttpServletRequest request) {
    return problem(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "Requête invalide.", request, Map.of());
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ProblemDetail tooLarge(MaxUploadSizeExceededException error, HttpServletRequest request) {
    return problem(
        HttpStatus.CONTENT_TOO_LARGE,
        "FILE_TOO_LARGE",
        "Le fichier dépasse la taille autorisée.",
        request,
        Map.of());
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ProblemDetail conflict(DataIntegrityViolationException error, HttpServletRequest request) {
    return problem(
        HttpStatus.CONFLICT,
        "DATA_CONFLICT",
        "Doublon ou contrainte d’intégrité non respectée.",
        request,
        Map.of());
  }

  @ExceptionHandler(TransientDataAccessException.class)
  ProblemDetail unavailable(TransientDataAccessException error, HttpServletRequest request) {
    return problem(
        HttpStatus.SERVICE_UNAVAILABLE,
        "TEMPORARILY_UNAVAILABLE",
        "Service temporairement indisponible.",
        request,
        Map.of());
  }

  private ProblemDetail problem(
      HttpStatus status,
      String code,
      String detail,
      HttpServletRequest request,
      Map<String, String> fields) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setType(
        URI.create("urn:labsphere:document:" + code.toLowerCase(java.util.Locale.ROOT)));
    problem.setTitle(status.getReasonPhrase());
    problem.setInstance(URI.create(request.getRequestURI()));
    problem.setProperty("code", code);
    problem.setProperty("traceId", UUID.randomUUID().toString());
    problem.setProperty("fieldErrors", fields);
    return problem;
  }
}
