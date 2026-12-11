package com.taskflow.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Tüm hataları frontend'in okuyabileceği tek bir JSON formatına çevirir:
 * { timestamp, status, error, message }
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log =
            LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler({
            TaskNotFoundException.class,
            CommentNotFoundException.class
    })
    public ResponseEntity<Map<String, Object>> handleTaskNotFound(
            RuntimeException exception
    ) {
        return build(HttpStatus.NOT_FOUND, exception.getMessage());
    }

    @ExceptionHandler(TaskAccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleTaskAccessDenied(
            TaskAccessDeniedException exception
    ) {
        return build(HttpStatus.FORBIDDEN, exception.getMessage());
    }

    // @Valid ile işaretlenmiş isteklerdeki alan hataları
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(
            MethodArgumentNotValidException exception
    ) {
        String message = exception.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(error -> error.getDefaultMessage())
                .distinct()
                .collect(Collectors.joining(" "));

        return build(HttpStatus.BAD_REQUEST, message);
    }

    // Bozuk JSON veya geçersiz enum değeri (ör. status=FOO)
    @ExceptionHandler({
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class
    })
    public ResponseEntity<Map<String, Object>> handleBadRequest(
            Exception exception
    ) {
        return build(HttpStatus.BAD_REQUEST, "İstek formatı hatalı.");
    }

    // Servislerden fırlatılan iş kuralı hataları
    // (ör. "Kullanıcı adı veya şifre hatalı.", "Bu e-posta zaten kayıtlı.")
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> handleRuntime(
            RuntimeException exception
    ) {
        return build(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    // Beklenmeyen her şey: logla, kullanıcıya genel mesaj ver
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleUnexpected(
            Exception exception
    ) {
        log.error("Beklenmeyen hata", exception);
        return build(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Beklenmeyen bir sunucu hatası oluştu."
        );
    }

    private ResponseEntity<Map<String, Object>> build(
            HttpStatus status,
            String message
    ) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);

        return ResponseEntity.status(status).body(body);
    }
}
