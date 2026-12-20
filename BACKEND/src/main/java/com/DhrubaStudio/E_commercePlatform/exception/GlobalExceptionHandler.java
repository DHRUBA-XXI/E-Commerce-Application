package com.DhrubaStudio.E_commercePlatform.exception;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.persistence.OptimisticLockException;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.validation.FieldError;
import org.springframework.validation.ObjectError;
import org.springframework.validation.method.ParameterErrors;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // --- Authentication Errors (401 Unauthorized) ---

    @ExceptionHandler(ExpiredJwtException.class)
    public ResponseEntity<ErrorResponse> handleExpiredJwtException(ExpiredJwtException ex) {
        log.warn("Expired JWT rejected: {}", ex.getMessage());
        return build(HttpStatus.UNAUTHORIZED, "Token Expired", "Your session has expired, please log in again.");
    }

    @ExceptionHandler(JwtException.class)
    public ResponseEntity<ErrorResponse> handleJwtException(JwtException ex) {
        log.warn("Invalid JWT rejected: {}", ex.getMessage());
        return build(HttpStatus.UNAUTHORIZED, "Invalid Token", "Authentication failed, please log in again.");
    }

    @ExceptionHandler(UsernameNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleUsernameNotFoundException(UsernameNotFoundException ex) {
        log.warn("User not found during authentication: {}", ex.getMessage());
        return build(HttpStatus.UNAUTHORIZED, "Invalid Token", "User account no longer exists.");
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadCredentialsException(BadCredentialsException ex) {
        log.warn("Failed login attempt: {}", ex.getMessage());
        return build(HttpStatus.UNAUTHORIZED, "Unauthorized", "Invalid email or password.");
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorResponse> handleAuthenticationException(AuthenticationException ex) {
        log.warn("Unauthenticated request blocked: {}", ex.getMessage());
        return build(HttpStatus.UNAUTHORIZED, "Unauthorized", "Authentication is required to access this resource.");
    }

    // --- Authorization Errors (403 Forbidden) ---

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDeniedException(AccessDeniedException ex) {
        log.warn("Access denied: {}", ex.getMessage());
        return build(HttpStatus.FORBIDDEN, "Forbidden", "You do not have permission to perform this action.");
    }

    // --- Not Found, Method & Media-Type Errors (404 / 405 / 415) ---

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleResourceNotFound(ResourceNotFoundException ex) {
        log.warn("Resource not found: {}", ex.getMessage());
        return build(HttpStatus.NOT_FOUND, "Not Found", safeMessage(ex.getMessage(), "Requested resource was not found."));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> handleNoResourceFound(NoResourceFoundException ex) {
        log.warn("Unknown endpoint requested: {}", ex.getResourcePath());
        return build(HttpStatus.NOT_FOUND, "Not Found", "The requested endpoint does not exist.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        String message = String.format("HTTP method '%s' is not supported for this endpoint.", ex.getMethod());
        log.warn(message);
        return build(HttpStatus.METHOD_NOT_ALLOWED, "Method Not Allowed", message);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
        String contentType = ex.getContentType() != null ? ex.getContentType().toString() : "missing";
        String message = String.format("Content-Type '%s' is not supported for this endpoint.", contentType);
        log.warn(message);
        return build(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported Media Type", message);
    }

    // --- Domain & Concurrency Conflicts (400 / 409) ---

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgumentException(IllegalArgumentException ex) {
        log.warn("Bad request handled: {}", ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, "Bad Request", safeMessage(ex.getMessage(), "Invalid request data."));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ErrorResponse> handleIllegalStateException(IllegalStateException ex) {
        log.warn("State conflict handled: {}", ex.getMessage());
        return build(HttpStatus.CONFLICT, "Conflict", safeMessage(ex.getMessage(), "Request conflicts with current state."));
    }

    @ExceptionHandler({ObjectOptimisticLockingFailureException.class, OptimisticLockException.class})
    public ResponseEntity<ErrorResponse> handleOptimisticLock(Exception ex) {
        log.warn("Optimistic locking conflict handled: {}", ex.getMessage());
        return build(HttpStatus.CONFLICT, "Conflict",
                "The resource was updated by another request. Please refresh and try again.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException ex) {
        Throwable root = ex.getMostSpecificCause();
        String raw = root.getMessage() != null ? root.getMessage().toLowerCase(Locale.ROOT) : "";
        log.warn("Database integrity violation: {}", root.getMessage());

        String clientMessage = "A record with conflicting data already exists or violates a database constraint.";

        if (raw.contains("uq_one_pending_order_per_user")) {
            clientMessage = "You already have an unpaid pending order. Complete payment or cancel it before starting a new checkout.";
        } else if (raw.contains("uq_orders_razorpay_order_id")) {
            clientMessage = "An order with this payment gateway reference already exists.";
        } else if (raw.contains("uq_orders_razorpay_payment_id")) {
            clientMessage = "This payment has already been applied to an order.";
        } else if (raw.contains("uq_categories_name_lower")) {
            clientMessage = "A category with this name already exists.";
        } else if (raw.contains("chk_products_stock_non_negative")) {
            clientMessage = "Stock quantity cannot be negative.";
        } else if (raw.contains("chk_products_price_positive")) {
            clientMessage = "Product price must be greater than zero.";
        } else if (raw.contains("email")) {
            clientMessage = "A user with this email already exists.";
        } else if (raw.contains("phone_number")) {
            clientMessage = "A user with this contact number already exists.";
        }

        return build(HttpStatus.CONFLICT, "Conflict", clientMessage);
    }

    // --- Request Validation & Parameter Errors (400 Bad Request) ---

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErrorResponse> handleMissingParam(MissingServletRequestParameterException ex) {
        String message = String.format("Required parameter '%s' is missing.", ex.getParameterName());
        log.warn(message);
        return build(HttpStatus.BAD_REQUEST, "Missing Parameter", message);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadableMessage(HttpMessageNotReadableException ex) {
        log.warn("Malformed request body: {}", ex.getMessage());
        return build(HttpStatus.BAD_REQUEST, "Malformed JSON Request",
                "Request body is missing or contains invalid data types.");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleMethodArgumentNotValid(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(err ->
                fieldErrors.putIfAbsent(err.getField(), safeMessage(err.getDefaultMessage(), "Invalid value")));

        log.warn("Validation failed for {} field(s)", fieldErrors.size());
        ErrorResponse errorResponse = new ErrorResponse(
                Instant.now(),
                HttpStatus.BAD_REQUEST.value(),
                "Validation Failed",
                "One or more fields have invalid values.",
                fieldErrors.isEmpty() ? null : fieldErrors);
        return new ResponseEntity<>(errorResponse, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ErrorResponse> handleHandlerMethodValidation(HandlerMethodValidationException ex) {
        if (ex.isForReturnValue()) {
            log.error("Controller return value validation failed: {}", ex.getMessage());
            return build(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Server Error",
                    "An unexpected error occurred. Please try again later.");
        }

        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (ParameterValidationResult result : ex.getParameterValidationResults()) {
            if (result instanceof ParameterErrors parameterErrors) {
                for (FieldError err : parameterErrors.getFieldErrors()) {
                    fieldErrors.putIfAbsent(err.getField(), safeMessage(err.getDefaultMessage(), "Invalid value"));
                }
                for (ObjectError err : parameterErrors.getGlobalErrors()) {
                    fieldErrors.putIfAbsent(err.getObjectName(), safeMessage(err.getDefaultMessage(), "Invalid value"));
                }
            } else {
                String paramName = result.getMethodParameter().getParameterName();
                String fieldName = (paramName != null && !paramName.isBlank()) ? paramName : "parameter";
                for (MessageSourceResolvable error : result.getResolvableErrors()) {
                    fieldErrors.putIfAbsent(fieldName, safeMessage(error.getDefaultMessage(), "Invalid value"));
                }
            }
        }
        for (MessageSourceResolvable error : ex.getCrossParameterValidationResults()) {
            fieldErrors.putIfAbsent("request", safeMessage(error.getDefaultMessage(), "Invalid request parameters."));
        }

        log.warn("Handler method validation failed: {}", fieldErrors);
        ErrorResponse errorResponse = new ErrorResponse(
                Instant.now(),
                HttpStatus.BAD_REQUEST.value(),
                "Validation Failed",
                "Invalid request parameters.",
                fieldErrors.isEmpty() ? null : fieldErrors);
        return new ResponseEntity<>(errorResponse, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        String message = String.format("Invalid value '%s' for parameter '%s'.", ex.getValue(), ex.getName());
        log.warn("Parameter type mismatch: {}", message);
        return build(HttpStatus.BAD_REQUEST, "Invalid Parameter", message);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(ConstraintViolationException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(violation -> {
            String path = violation.getPropertyPath() != null ? violation.getPropertyPath().toString() : "parameter";
            String fieldName = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
            fieldErrors.putIfAbsent(fieldName, safeMessage(violation.getMessage(), "Invalid value"));
        });

        log.warn("Request parameter validation failed: {}", fieldErrors);
        ErrorResponse errorResponse = new ErrorResponse(
                Instant.now(),
                HttpStatus.BAD_REQUEST.value(),
                "Validation Failed",
                "Invalid request parameters.",
                fieldErrors.isEmpty() ? null : fieldErrors);
        return new ResponseEntity<>(errorResponse, HttpStatus.BAD_REQUEST);
    }

    // --- Catch-All (500 Internal Server Error) ---

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGlobalException(Exception ex) {
        log.error("Unhandled server error caught: ", ex);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Server Error",
                "An unexpected error occurred. Please try again later.");
    }

    private ResponseEntity<ErrorResponse> build(HttpStatus status, String error, String message) {
        return new ResponseEntity<>(new ErrorResponse(Instant.now(), status.value(), error, message), status);
    }

    private String safeMessage(String message, String fallback) {
        return (message == null || message.isBlank()) ? fallback : message;
    }
}
