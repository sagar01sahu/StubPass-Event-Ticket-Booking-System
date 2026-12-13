package com.stubpass.exception;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.*;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AppException.class)
    public ResponseEntity<Map<String, Object>> handleAppException(AppException ex) {
        return buildError(ex.getStatus(), ex.getCode(), ex.getMessage(), ex.getDetails());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, List<String>> details = new LinkedHashMap<>();
        String firstMessage = "Invalid request payload";
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            String msg = fe.getDefaultMessage() != null ? fe.getDefaultMessage() : "Invalid value";
            if (details.isEmpty()) {
                firstMessage = msg;
            }
            details.computeIfAbsent(fe.getField(), k -> new ArrayList<>()).add(msg);
        }
        return buildError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", firstMessage, details);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        return buildError(
            HttpStatus.BAD_REQUEST,
            "VALIDATION_ERROR",
            "Invalid request payload. Numeric fields must use valid whole numbers where required.",
            null
        );
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Map<String, Object>> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        return buildError(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Invalid parameter: " + ex.getName(), null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        return buildError(
            HttpStatus.CONFLICT,
            "CONFLICT",
            "A database uniqueness or integrity constraint was violated.",
            null
        );
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(Exception ex) {
        return buildError(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "INTERNAL_SERVER_ERROR",
            "Something went wrong. Please try again later.",
            null
        );
    }

    private ResponseEntity<Map<String, Object>> buildError(
        HttpStatus status,
        String code,
        String message,
        Map<String, List<String>> details
    ) {
        Map<String, Object> errorBody = new LinkedHashMap<>();
        errorBody.put("code", code);
        errorBody.put("message", message);
        if (details != null && !details.isEmpty()) {
            errorBody.put("details", details);
        }
        return ResponseEntity.status(status).body(Map.of("error", errorBody));
    }
}
