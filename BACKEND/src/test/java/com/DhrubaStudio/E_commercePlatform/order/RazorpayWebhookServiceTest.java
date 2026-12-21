package com.DhrubaStudio.E_commercePlatform.order;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RazorpayWebhookServiceTest {

    private static final String TEST_SECRET = "unit_test_webhook_secret_32_bytes_min";

    @Mock
    private OrderService orderService;

    private RazorpayWebhookService webhookService;

    @BeforeEach
    void setUp() {
        webhookService = new RazorpayWebhookService(orderService, TEST_SECRET);
    }

    @Test
    void constructor_rejectsBlankSecret() {
        assertThatThrownBy(() -> new RazorpayWebhookService(orderService, "   "))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("razorpay.webhook-secret");
    }

    @Test
    void processWebhook_rejectsBlankPayloadOrMissingSignature() {
        assertThatThrownBy(() -> webhookService.processWebhook(" ", "sig", "evt_1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Webhook payload is required.");

        assertThatThrownBy(() -> webhookService.processWebhook("{}", null, "evt_1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Missing X-Razorpay-Signature header.");
    }

    @Test
    void processWebhook_rejectsInvalidSignature() {
        String payload = "{\"event\":\"payment.captured\"}";

        assertThatThrownBy(() -> webhookService.processWebhook(payload, "deadbeef", "evt_1"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid webhook signature.");

        verifyNoInteractions(orderService);
    }

    @Test
    void processWebhook_rejectsMalformedJsonEvenWithValidSignature() throws Exception {
        String malformed = "{not-valid-json";

        assertThatThrownBy(() -> webhookService.processWebhook(malformed, sign(malformed), "evt_2"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Malformed webhook JSON payload.");

        verifyNoInteractions(orderService);
    }

    @Test
    void processWebhook_paymentCaptured_delegatesAndReturnsOutcome() throws Exception {
        String payload = """
                {
                  "event": "payment.captured",
                  "payload": {
                    "payment": {
                      "entity": {
                        "id": "pay_123",
                        "order_id": "order_123",
                        "amount": 149900,
                        "currency": "INR"
                      }
                    }
                  }
                }
                """;
        when(orderService.handleRazorpayPaymentCaptured("order_123", "pay_123", 149900L, "INR"))
                .thenReturn(OrderService.WebhookOutcome.CONFIRMED);

        String action = webhookService.processWebhook(payload, sign(payload), "evt_3");

        assertThat(action).isEqualTo("CONFIRMED");
        verify(orderService).handleRazorpayPaymentCaptured("order_123", "pay_123", 149900L, "INR");
    }

    @Test
    void processWebhook_orderPaid_fallsBackToOrderEntityFieldsAndRetriesOnceOnOptimisticLock() throws Exception {
        String payload = """
                {
                  "event": "order.paid",
                  "payload": {
                    "payment": { "entity": { "id": "pay_456" } },
                    "order": { "entity": { "id": "order_456", "amount_paid": 250000, "currency": "INR" } }
                  }
                }
                """;
        when(orderService.handleRazorpayPaymentCaptured("order_456", "pay_456", 250000L, "INR"))
                .thenThrow(new ObjectOptimisticLockingFailureException(Order.class, 8L))
                .thenReturn(OrderService.WebhookOutcome.ALREADY_PROCESSED);

        String action = webhookService.processWebhook(payload, sign(payload), "evt_4");

        assertThat(action).isEqualTo("ALREADY_PROCESSED");
        verify(orderService, times(2)).handleRazorpayPaymentCaptured("order_456", "pay_456", 250000L, "INR");
    }

    @Test
    void processWebhook_paymentFailed_logsWithoutMutatingOrder() throws Exception {
        String payload = """
                {
                  "event": "payment.failed",
                  "payload": {
                    "payment": {
                      "entity": {
                        "id": "pay_fail_1",
                        "order_id": "order_789",
                        "error_code": "BAD_REQUEST_ERROR",
                        "error_description": "Bank declined"
                      }
                    }
                  }
                }
                """;

        String action = webhookService.processWebhook(payload, sign(payload), "evt_5");

        assertThat(action).isEqualTo("PAYMENT_FAILED_LOGGED");
        verifyNoInteractions(orderService);
    }

    @Test
    void processWebhook_unhandledEvent_returnsIgnoredEvent() throws Exception {
        String payload = "{\"event\":\"payment.authorized\",\"payload\":{}}";

        String action = webhookService.processWebhook(payload, sign(payload), "evt_6");

        assertThat(action).isEqualTo("IGNORED_EVENT");
        verifyNoInteractions(orderService);
    }

    private String sign(String payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(TEST_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }
}
