package com.DhrubaStudio.E_commercePlatform.order;

import com.DhrubaStudio.E_commercePlatform.cart.Cart;
import com.DhrubaStudio.E_commercePlatform.cart.CartItem;
import com.DhrubaStudio.E_commercePlatform.cart.CartService;
import com.DhrubaStudio.E_commercePlatform.exception.LatePaymentException;
import com.DhrubaStudio.E_commercePlatform.inventory.Product;
import com.DhrubaStudio.E_commercePlatform.inventory.ProductRepository;
import com.DhrubaStudio.E_commercePlatform.notifications.EmailService;
import com.DhrubaStudio.E_commercePlatform.order.dto.OrderResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.PaymentVerificationDTO;
import com.DhrubaStudio.E_commercePlatform.user.CustomerProfile;
import com.DhrubaStudio.E_commercePlatform.user.User;
import com.DhrubaStudio.E_commercePlatform.user.UserRepository;
import com.razorpay.OrderClient;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    private static final String KEY_SECRET = "rzp_unit_test_key_secret";

    @Mock private UserRepository userRepository;
    @Mock private ProductRepository productRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private CartService cartService;
    @Mock private EmailService emailService;
    @Mock private RazorpayClient razorpayClient;
    @Mock private OrderClient orderClient;

    private OrderService orderService;

    @BeforeEach
    void setUp() {
        razorpayClient.orders = orderClient;
        TransactionTemplate immediateTxTemplate = new TransactionTemplate() {
            @Override
            public <T> T execute(TransactionCallback<T> action) {
                return action.doInTransaction(new SimpleTransactionStatus());
            }
        };
        orderService = new OrderService(
                userRepository, productRepository, orderRepository,
                cartService, emailService, razorpayClient,
                immediateTxTemplate, KEY_SECRET);
    }

    @Test
    void processCheckout_locksProductsAscendingDeductsStockAndAttachesRazorpayId() throws Exception {
        User buyer = completeCustomer("buyer@example.com");
        Product prod2 = activeProduct(2L, "Glass Jar", new BigDecimal("500.00"), 10);
        Product prod5 = activeProduct(5L, "Flask", new BigDecimal("850.00"), 4);

        Cart cart = new Cart("buyer@example.com");
        cart.setItems(List.of(new CartItem(5L, 1), new CartItem(2L, 2)));

        when(cartService.getCart("buyer@example.com")).thenReturn(cart);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(buyer));
        when(orderRepository.existsByUserEmailAndStatus("buyer@example.com", Order.OrderStatus.PENDING))
                .thenReturn(false);
        when(productRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(prod2));
        when(productRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(prod5));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(42L);
            }
            return o;
        });
        when(orderClient.create(any(JSONObject.class)))
                .thenReturn(new com.razorpay.Order(new JSONObject().put("id", "order_rzp_42")));
        when(orderRepository.findById(42L)).thenAnswer(inv -> {
            Order o = new Order();
            o.setId(42L);
            o.setUser(buyer);
            o.setStatus(Order.OrderStatus.PENDING);
            o.setTotalAmount(new BigDecimal("1850.00"));
            o.setOrderDate(Instant.now());
            return Optional.of(o);
        });

        Order result = orderService.processCheckout("  BUYER@example.com ");

        assertThat(result.getId()).isEqualTo(42L);
        assertThat(result.getRazorpayOrderId()).isEqualTo("order_rzp_42");
        assertThat(result.getStatus()).isEqualTo(Order.OrderStatus.PENDING);
        assertThat(prod2.getStockQuantity()).isEqualTo(8);
        assertThat(prod5.getStockQuantity()).isEqualTo(3);

        // Verify deadlock-prevention ascending lock order (ID 2 before ID 5)
        InOrder lockOrder = inOrder(productRepository);
        lockOrder.verify(productRepository).findByIdForUpdate(2L);
        lockOrder.verify(productRepository).findByIdForUpdate(5L);
        verify(cartService, never()).clearCart(any());
    }

    @Test
    void processCheckout_rejectsExistingPendingOrder() {
        Cart cart = new Cart("buyer@example.com");
        cart.setItems(List.of(new CartItem(1L, 1)));
        when(cartService.getCart("buyer@example.com")).thenReturn(cart);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(completeCustomer("buyer@example.com")));
        when(orderRepository.existsByUserEmailAndStatus("buyer@example.com", Order.OrderStatus.PENDING))
                .thenReturn(true);

        assertThatThrownBy(() -> orderService.processCheckout("buyer@example.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("unpaid pending order");

        verifyNoInteractions(productRepository, orderClient);
    }

    @Test
    void processCheckout_rejectsIncompleteProfile() {
        User buyer = new User();
        buyer.setEmail("buyer@example.com");
        buyer.setCustomerProfile(new CustomerProfile("Dhruba", null, null));

        Cart cart = new Cart("buyer@example.com");
        cart.setItems(List.of(new CartItem(1L, 1)));
        when(cartService.getCart("buyer@example.com")).thenReturn(cart);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(buyer));
        when(orderRepository.existsByUserEmailAndStatus("buyer@example.com", Order.OrderStatus.PENDING))
                .thenReturn(false);

        assertThatThrownBy(() -> orderService.processCheckout("buyer@example.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("profile data is incomplete");

        verifyNoInteractions(productRepository, orderClient);
    }

    @Test
    void processCheckout_restoresStockWhenRazorpayGatewayFails() throws Exception {
        User buyer = completeCustomer("buyer@example.com");
        Product prod = activeProduct(3L, "Cast Iron Pan", new BigDecimal("1200.00"), 5);
        Cart cart = new Cart("buyer@example.com");
        cart.setItems(List.of(new CartItem(3L, 2)));

        when(cartService.getCart("buyer@example.com")).thenReturn(cart);
        when(userRepository.findByEmail("buyer@example.com")).thenReturn(Optional.of(buyer));
        when(orderRepository.existsByUserEmailAndStatus("buyer@example.com", Order.OrderStatus.PENDING))
                .thenReturn(false);
        when(productRepository.findByIdForUpdate(3L)).thenReturn(Optional.of(prod));

        final Order[] savedHolder = new Order[1];
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            if (o.getId() == null) {
                o.setId(99L);
            }
            savedHolder[0] = o;
            return o;
        });
        when(orderClient.create(any(JSONObject.class))).thenThrow(new RazorpayException("Gateway down"));
        when(orderRepository.findWithItemsById(99L)).thenAnswer(inv -> Optional.of(savedHolder[0]));
        when(productRepository.incrementStock(3L, 2)).thenReturn(1);

        assertThatThrownBy(() -> orderService.processCheckout("buyer@example.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Could not initiate payment gateway");

        verify(productRepository).incrementStock(3L, 2);
        assertThat(savedHolder[0].getStatus()).isEqualTo(Order.OrderStatus.CANCELLED);
    }

    @Test
    void verifyRazorpayPayment_validSignatureConfirmsClearsCartAndEmails() throws Exception {
        Order order = sampleOrder(10L, "buyer@example.com", Order.OrderStatus.PENDING, new BigDecimal("849.00"));
        order.setRazorpayOrderId("order_ok_10");
        when(orderRepository.findByRazorpayOrderId("order_ok_10")).thenReturn(Optional.of(order));

        PaymentVerificationDTO dto = new PaymentVerificationDTO();
        dto.setRazorpayOrderId("order_ok_10");
        dto.setRazorpayPaymentId("pay_ok_10");
        dto.setRazorpaySignature(signPayment("order_ok_10", "pay_ok_10"));

        OrderResponseDTO response = orderService.verifyRazorpayPayment(dto, "buyer@example.com");

        assertThat(response.getStatus()).isEqualTo("PROCESSING");
        assertThat(response.getRazorpayPaymentId()).isEqualTo("pay_ok_10");
        assertThat(response.isRefundRequired()).isFalse();
        verify(cartService).clearCart("buyer@example.com");
        verify(emailService).sendOrderConfirmationMail(
                "buyer@example.com", 10L, new BigDecimal("849.00"), "123 Park St, Kolkata");
    }

    @Test
    void verifyRazorpayPayment_rejectsInvalidSignatureWithoutHittingDatabase() {
        PaymentVerificationDTO dto = new PaymentVerificationDTO();
        dto.setRazorpayOrderId("order_bad_1");
        dto.setRazorpayPaymentId("pay_bad_1");
        dto.setRazorpaySignature("invalid_sig");

        assertThatThrownBy(() -> orderService.verifyRazorpayPayment(dto, "buyer@example.com"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Invalid signature");

        verifyNoInteractions(orderRepository, cartService, emailService);
    }

    @Test
    void verifyRazorpayPayment_cancelledOrderPersistsRefundFlagAndThrowsLatePaymentException() throws Exception {
        Order order = sampleOrder(11L, "buyer@example.com", Order.OrderStatus.CANCELLED, new BigDecimal("849.00"));
        order.setRazorpayOrderId("order_late_11");
        when(orderRepository.findByRazorpayOrderId("order_late_11")).thenReturn(Optional.of(order));

        PaymentVerificationDTO dto = new PaymentVerificationDTO();
        dto.setRazorpayOrderId("order_late_11");
        dto.setRazorpayPaymentId("pay_late_11");
        dto.setRazorpaySignature(signPayment("order_late_11", "pay_late_11"));

        assertThatThrownBy(() -> orderService.verifyRazorpayPayment(dto, "buyer@example.com"))
                .isInstanceOf(LatePaymentException.class)
                .hasMessageContaining("will be refunded");

        assertThat(order.isRefundRequired()).isTrue();
        assertThat(order.getRazorpayPaymentId()).isEqualTo("pay_late_11");
        verify(orderRepository).save(order);
        verifyNoInteractions(cartService, emailService);
    }

    @Test
    void handleRazorpayPaymentCaptured_flagsAmountMismatchWithoutConfirming() {
        Order order = sampleOrder(12L, "buyer@example.com", Order.OrderStatus.PENDING, new BigDecimal("1000.00"));
        order.setRazorpayOrderId("order_mis_12");
        when(orderRepository.findByRazorpayOrderId("order_mis_12")).thenReturn(Optional.of(order));

        OrderService.WebhookOutcome outcome =
                orderService.handleRazorpayPaymentCaptured("order_mis_12", "pay_mis_12", 100L, "INR");

        assertThat(outcome).isEqualTo(OrderService.WebhookOutcome.AMOUNT_MISMATCH_FLAGGED);
        assertThat(order.getStatus()).isEqualTo(Order.OrderStatus.PENDING);
        assertThat(order.isRefundRequired()).isTrue();
        assertThat(order.getRazorpayPaymentId()).isEqualTo("pay_mis_12");
        verify(orderRepository).save(order);
        verifyNoInteractions(cartService, emailService);
    }

    @Test
    void handleRazorpayPaymentCaptured_isIdempotentWhenAlreadyProcessing() {
        Order order = sampleOrder(13L, "buyer@example.com", Order.OrderStatus.PROCESSING, new BigDecimal("500.00"));
        order.setRazorpayOrderId("order_dup_13");
        order.setRazorpayPaymentId("pay_dup_13");
        when(orderRepository.findByRazorpayOrderId("order_dup_13")).thenReturn(Optional.of(order));

        OrderService.WebhookOutcome outcome =
                orderService.handleRazorpayPaymentCaptured("order_dup_13", "pay_dup_13", 50000L, "INR");

        assertThat(outcome).isEqualTo(OrderService.WebhookOutcome.ALREADY_PROCESSED);
        verify(orderRepository, never()).save(any());
        verifyNoInteractions(cartService, emailService);
    }

    @Test
    void updateOrderStatus_enforcesStateMachineAndRestoresStockOnCancel() {
        Order processing = sampleOrder(14L, "buyer@example.com", Order.OrderStatus.PROCESSING, new BigDecimal("849.00"));
        Product prod = activeProduct(1L, "Flask", new BigDecimal("849.00"), 10);
        processing.addOrderItem(new OrderItem(processing, prod, 2, new BigDecimal("849.00"), "Flask"));
        when(orderRepository.findWithDetailsById(14L)).thenReturn(Optional.of(processing));
        when(productRepository.incrementStock(1L, 2)).thenReturn(1);

        OrderResponseDTO cancelled = orderService.updateOrderStatus(14L, "cancelled");
        assertThat(cancelled.getStatus()).isEqualTo("CANCELLED");
        verify(productRepository).incrementStock(1L, 2);

        // Terminal CANCELLED -> SHIPPED must be rejected
        assertThatThrownBy(() -> orderService.updateOrderStatus(14L, "SHIPPED"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Cannot transition order from CANCELLED to SHIPPED");
    }

    @Test
    void cancelPendingOrder_blocksNonOwner() {
        Order order = sampleOrder(15L, "owner@example.com", Order.OrderStatus.PENDING, new BigDecimal("500.00"));
        when(orderRepository.findWithDetailsById(15L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.cancelPendingOrder(15L, "other@example.com"))
                .isInstanceOf(AccessDeniedException.class);
        verify(productRepository, never()).incrementStock(any(), any(Integer.class));
    }

    // -- Helpers --

    private User completeCustomer(String email) {
        User u = new User();
        u.setId(1L);
        u.setEmail(email);
        u.setRole(User.Role.CUSTOMER);
        CustomerProfile profile = new CustomerProfile("Dhruba", "Maitra", "123 Park St, Kolkata");
        profile.setUser(u);
        u.setCustomerProfile(profile);
        return u;
    }

    private Product activeProduct(Long id, String name, BigDecimal price, int stock) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setDescription("Desc");
        p.setPrice(price);
        p.setStockQuantity(stock);
        p.setActive(true);
        return p;
    }

    private Order sampleOrder(Long id, String email, Order.OrderStatus status, BigDecimal total) {
        Order o = new Order();
        o.setId(id);
        o.setUser(completeCustomer(email));
        o.setOrderDate(Instant.now());
        o.setStatus(status);
        o.setTotalAmount(total);
        o.setShippingAddress("123 Park St, Kolkata");
        return o;
    }

    private String signPayment(String razorpayOrderId, String razorpayPaymentId) throws Exception {
        String payload = razorpayOrderId + "|" + razorpayPaymentId;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(KEY_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
    }
}
