package com.DhrubaStudio.E_commercePlatform.order;

import com.DhrubaStudio.E_commercePlatform.common.dto.PagedResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.CheckoutResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.OrderResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.OrderStatusUpdateRequestDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.PaymentVerificationDTO;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/orders")
@Validated
public class OrderController {

    private final OrderService orderService;
    private final String razorpayKeyId;
    private final long pendingTimeoutMinutes;

    public OrderController(OrderService orderService,
                           @Value("${razorpay.key-id}") String razorpayKeyId,
                           @Value("${app.orders.pending-timeout-minutes:10}") long pendingTimeoutMinutes) {
        if (pendingTimeoutMinutes <= 0) {
            throw new IllegalStateException("app.orders.pending-timeout-minutes must be greater than 0.");
        }
        this.orderService = orderService;
        this.razorpayKeyId = razorpayKeyId;
        this.pendingTimeoutMinutes = pendingTimeoutMinutes;
    }

    @PostMapping("/checkout")
    public ResponseEntity<CheckoutResponseDTO> checkout(@AuthenticationPrincipal UserDetails userDetails) {
        Order savedOrder = orderService.processCheckout(userDetails.getUsername());
        return new ResponseEntity<>(
                CheckoutResponseDTO.fromOrder(savedOrder, razorpayKeyId, pendingTimeoutMinutes),
                HttpStatus.CREATED);
    }

    @PostMapping("/verify-payment")
    public ResponseEntity<OrderResponseDTO> verifyPayment(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody PaymentVerificationDTO verificationDTO) {
        OrderResponseDTO confirmedOrder = orderService.verifyRazorpayPayment(
                verificationDTO, userDetails.getUsername());
        return ResponseEntity.ok(confirmedOrder);
    }

    @PostMapping("/{orderId}/cancel")
    public ResponseEntity<OrderResponseDTO> cancelPendingOrder(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable @Positive(message = "Order ID must be positive") Long orderId) {
        return ResponseEntity.ok(orderService.cancelPendingOrder(orderId, userDetails.getUsername()));
    }

    @GetMapping("/orderHistory")
    public ResponseEntity<List<OrderResponseDTO>> getUserOrderHistory(
            @AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(orderService.getOrderHistory(userDetails.getUsername()));
    }

    @GetMapping("/{orderId}")
    public ResponseEntity<OrderResponseDTO> getOrderById(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable @Positive(message = "Order ID must be positive") Long orderId) {
        boolean isAdmin = userDetails.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMINISTRATOR".equals(a.getAuthority()));
        return ResponseEntity.ok(orderService.getOrderById(orderId, userDetails.getUsername(), isAdmin));
    }

    @GetMapping("/admin")
    public ResponseEntity<PagedResponseDTO<OrderResponseDTO>> getAllOrdersForAdmin(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int pageNo,
            @RequestParam(defaultValue = "10") int pageSize) {
        return ResponseEntity.ok(orderService.getAllOrdersForAdmin(status, pageNo, pageSize));
    }

    @GetMapping("/pending")
    public ResponseEntity<CheckoutResponseDTO> getPendingOrder(
            @AuthenticationPrincipal UserDetails userDetails) {
        Order pendingOrder = orderService.getPendingOrder(userDetails.getUsername());
        return ResponseEntity.ok(
                CheckoutResponseDTO.fromOrder(pendingOrder, razorpayKeyId, pendingTimeoutMinutes));
    }

    @PutMapping("/{orderId}/status")
    public ResponseEntity<OrderResponseDTO> updateOrderStatus(
            @PathVariable @Positive(message = "Order ID must be positive") Long orderId,
            @Valid @RequestBody OrderStatusUpdateRequestDTO request) {
        OrderResponseDTO updatedOrder = orderService.updateOrderStatus(orderId, request.getStatus());
        return ResponseEntity.ok(updatedOrder);
    }
}
