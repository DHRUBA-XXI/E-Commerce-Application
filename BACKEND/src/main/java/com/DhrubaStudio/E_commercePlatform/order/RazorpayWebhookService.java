package com.DhrubaStudio.E_commercePlatform.order;

import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import jakarta.persistence.OptimisticLockException;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONException;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class RazorpayWebhookService {

    private final OrderService orderService;
    private final String webhookSecret;

    public RazorpayWebhookService(
            OrderService orderService,
            @Value("${razorpay.webhook-secret}") String webhookSecret) {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            throw new IllegalStateException("razorpay.webhook-secret must not be blank.");
        }
        this.orderService = orderService;
        this.webhookSecret = webhookSecret;
    }

    public String processWebhook(String rawPayload, String signature, String eventId) {
        if (rawPayload == null || rawPayload.isBlank()) {
            throw new IllegalArgumentException("Webhook payload is required.");
        }
        if (signature == null || signature.isBlank()) {
            throw new IllegalArgumentException("Missing X-Razorpay-Signature header.");
        }

        boolean validSignature;
        try {
            validSignature = Utils.verifyWebhookSignature(rawPayload, signature.trim(), webhookSecret);
        } catch (RazorpayException e) {
            log.error("Error verifying Razorpay webhook signature (eventId={})", eventId, e);
            throw new IllegalStateException("Unable to verify webhook signature.");
        }

        if (!validSignature) {
            log.warn("Rejected Razorpay webhook with invalid signature (eventId={})", eventId);
            throw new IllegalArgumentException("Invalid webhook signature.");
        }

        JSONObject root;
        try {
            root = new JSONObject(rawPayload);
        } catch (JSONException e) {
            log.warn("Rejected Razorpay webhook with malformed JSON (eventId={})", eventId);
            throw new IllegalArgumentException("Malformed webhook JSON payload.");
        }

        String event = optNonBlankString(root, "event");
        if (event == null) {
            throw new IllegalArgumentException("Webhook payload is missing 'event' field.");
        }

        log.info("Received verified Razorpay webhook event='{}' (eventId={})", event, eventId);

        return switch (event) {
            case "payment.captured", "order.paid" -> handlePaymentCapturedEvent(root, event, eventId);
            case "payment.failed" -> handlePaymentFailedEvent(root, eventId);
            default -> {
                log.debug("Ignoring unhandled Razorpay webhook event='{}' (eventId={})", event, eventId);
                yield "IGNORED_EVENT";
            }
        };
    }

    private String handlePaymentCapturedEvent(JSONObject root, String event, String eventId) {
        JSONObject payload = root.optJSONObject("payload");
        JSONObject paymentEntity = extractEntity(payload, "payment");
        JSONObject orderEntity = extractEntity(payload, "order");

        String razorpayPaymentId = optNonBlankString(paymentEntity, "id");
        String razorpayOrderId = optNonBlankString(paymentEntity, "order_id");
        if (razorpayOrderId == null) {
            razorpayOrderId = optNonBlankString(orderEntity, "id");
        }

        if (razorpayOrderId == null || razorpayPaymentId == null) {
            log.warn("Razorpay webhook event='{}' (eventId={}) missing order_id or payment_id. Ignoring.", event, eventId);
            return "MISSING_IDENTIFIERS";
        }

        Long paidAmountInPaise = optLong(paymentEntity, "amount");
        if (paidAmountInPaise == null) {
            paidAmountInPaise = optLong(orderEntity, "amount_paid");
        }
        String currency = optNonBlankString(paymentEntity, "currency");
        if (currency == null) {
            currency = optNonBlankString(orderEntity, "currency");
        }

        try {
            return orderService
                    .handleRazorpayPaymentCaptured(razorpayOrderId, razorpayPaymentId, paidAmountInPaise, currency)
                    .name();
        } catch (ObjectOptimisticLockingFailureException | OptimisticLockException e) {
            log.info("Optimistic lock race on webhook event='{}' for Razorpay Order {} (eventId={}); retrying once.",
                    event, razorpayOrderId, eventId);
            return orderService
                    .handleRazorpayPaymentCaptured(razorpayOrderId, razorpayPaymentId, paidAmountInPaise, currency)
                    .name();
        }
    }

    private String handlePaymentFailedEvent(JSONObject root, String eventId) {
        JSONObject payload = root.optJSONObject("payload");
        JSONObject paymentEntity = extractEntity(payload, "payment");

        String razorpayOrderId = optNonBlankString(paymentEntity, "order_id");
        String razorpayPaymentId = optNonBlankString(paymentEntity, "id");
        String errorCode = optNonBlankString(paymentEntity, "error_code");
        String errorDescription = optNonBlankString(paymentEntity, "error_description");

        log.warn("Razorpay payment.failed (eventId={}): orderId={}, paymentId={}, errorCode={}, description={}. " +
                        "Keeping order PENDING so customer may retry within the reservation window.",
                eventId, razorpayOrderId, razorpayPaymentId, errorCode, errorDescription);
        return "PAYMENT_FAILED_LOGGED";
    }

    private JSONObject extractEntity(JSONObject payload, String wrapperKey) {
        if (payload == null) {
            return null;
        }
        JSONObject wrapper = payload.optJSONObject(wrapperKey);
        return wrapper != null ? wrapper.optJSONObject("entity") : null;
    }

    private String optNonBlankString(JSONObject obj, String key) {
        if (obj == null || obj.isNull(key)) {
            return null;
        }
        Object value = obj.opt(key);
        if (value instanceof String str && !str.isBlank()) {
            return str;
        }
        return null;
    }

    private Long optLong(JSONObject obj, String key) {
        if (obj == null || obj.isNull(key)) {
            return null;
        }
        Object value = obj.opt(key);
        return (value instanceof Number num) ? num.longValue() : null;
    }
}
