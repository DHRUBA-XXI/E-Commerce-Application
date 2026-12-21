package com.DhrubaStudio.E_commercePlatform.order;

import com.DhrubaStudio.E_commercePlatform.cart.Cart;
import com.DhrubaStudio.E_commercePlatform.cart.CartItem;
import com.DhrubaStudio.E_commercePlatform.cart.CartService;
import com.DhrubaStudio.E_commercePlatform.common.dto.PagedResponseDTO;
import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.inventory.Product;
import com.DhrubaStudio.E_commercePlatform.inventory.ProductRepository;
import com.DhrubaStudio.E_commercePlatform.notifications.EmailService;
import com.DhrubaStudio.E_commercePlatform.order.dto.CheckoutResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.OrderItemResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.OrderResponseDTO;
import com.DhrubaStudio.E_commercePlatform.order.dto.PaymentVerificationDTO;
import com.DhrubaStudio.E_commercePlatform.user.User;
import com.DhrubaStudio.E_commercePlatform.user.UserRepository;
import com.DhrubaStudio.E_commercePlatform.exception.LatePaymentException;

import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;

@Slf4j
@Service
public class OrderService {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final CartService cartService;
    private final EmailService emailService;
    private final RazorpayClient razorpayClient;
    private final TransactionTemplate transactionTemplate;
    private final String razorpayKeySecret;

    private static final Map<Order.OrderStatus, Set<Order.OrderStatus>> ALLOWED_TRANSITIONS = Map.of(
            Order.OrderStatus.PENDING, Set.of(Order.OrderStatus.PROCESSING, Order.OrderStatus.CANCELLED),
            Order.OrderStatus.PROCESSING, Set.of(Order.OrderStatus.SHIPPED, Order.OrderStatus.CANCELLED),
            Order.OrderStatus.SHIPPED, Set.of(Order.OrderStatus.DELIVERED),
            Order.OrderStatus.DELIVERED, Set.of(),
            Order.OrderStatus.CANCELLED, Set.of()
    );

    enum WebhookOutcome {
        CONFIRMED,
        ALREADY_PROCESSED,
        LATE_PAYMENT_FLAGGED,
        AMOUNT_MISMATCH_FLAGGED,
        ORDER_NOT_FOUND
    }


    public OrderService(UserRepository userRepository,
                        ProductRepository productRepository,
                        OrderRepository orderRepository,
                        CartService cartService,
                        EmailService emailService,
                        RazorpayClient razorpayClient,
                        TransactionTemplate transactionTemplate,
                        @Value("${razorpay.key-secret}") String razorpayKeySecret) {
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.cartService = cartService;
        this.emailService = emailService;
        this.razorpayClient = razorpayClient;
        this.transactionTemplate = transactionTemplate;
        this.razorpayKeySecret = razorpayKeySecret;
    }

    public Order processCheckout(String email) {
        String normalizedEmail = normalizeEmail(email);
        log.info("Starting checkout process for user: {}", normalizedEmail);

        Cart cart = cartService.getCart(normalizedEmail);
        if (cart == null || cart.getItems().isEmpty()) {
            log.warn("Checkout blocked for user {}. Cart is empty.", normalizedEmail);
            throw new IllegalArgumentException("Cannot process checkout. Your cart is empty.");
        }

        // Validate, deduplicate, overflow-check, and sort ascending by productId to prevent deadlocks
        Map<Long, Integer> requestedQuantities = new TreeMap<>();
        for (CartItem item : cart.getItems()) {
            if (item == null || item.getProductId() == null || item.getProductId() <= 0) {
                throw new IllegalArgumentException("Cart contains an invalid product reference.");
            }
            if (item.getQuantity() == null || item.getQuantity() <= 0) {
                throw new IllegalArgumentException("Invalid quantity for product ID: " + item.getProductId());
            }
            try {
                requestedQuantities.merge(item.getProductId(), item.getQuantity(), Math::addExact);
            } catch (ArithmeticException e) {
                throw new IllegalArgumentException("Quantity exceeds supported limit for product ID: " + item.getProductId());
            }
        }

        // TX 1: Validate profile & pending state, lock products, deduct stock, persist PENDING order
        Order pendingOrder = transactionTemplate.execute(status -> {
            User buyer = userRepository.findByEmail(normalizedEmail)
                    .orElseThrow(() -> new ResourceNotFoundException("User not found: " + normalizedEmail));

            if (orderRepository.existsByUserEmailAndStatus(normalizedEmail, Order.OrderStatus.PENDING)) {
                throw new IllegalStateException(
                        "You already have an unpaid pending order. Complete payment or cancel it before starting a new checkout.");
            }

            if (buyer.getCustomerProfile() == null || !buyer.getCustomerProfile().isProfileComplete()) {
                log.warn("Checkout blocked for user {}. Profile is incomplete.", normalizedEmail);
                throw new IllegalStateException("User: " + normalizedEmail + " profile data is incomplete.");
            }

            Order order = new Order();
            order.setUser(buyer);
            order.setOrderDate(Instant.now());
            order.setStatus(Order.OrderStatus.PENDING);
            order.setShippingAddress(buyer.getCustomerProfile().getShippingAddress().trim());

            BigDecimal totalOrderPrice = BigDecimal.ZERO;

            for (Map.Entry<Long, Integer> entry : requestedQuantities.entrySet()) {
                Long productId = entry.getKey();
                int quantity = entry.getValue();

                Product product = productRepository.findByIdForUpdate(productId)
                        .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

                if (!product.isActive()) {
                    throw new IllegalStateException("Product is no longer available: " + product.getName());
                }
                if (product.getPrice() == null || product.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new IllegalStateException("Product ID " + productId + " has an invalid price.");
                }

                int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
                if (availableStock < quantity) {
                    log.warn("Checkout failed. Insufficient stock for product ID {}. Requested: {}, Available: {}",
                            product.getId(), quantity, availableStock);
                    throw new IllegalStateException("Insufficient stock for Product: " + product.getName()
                            + ". Available: " + availableStock);
                }

                product.setStockQuantity(availableStock - quantity);

                OrderItem orderItem = new OrderItem();
                orderItem.setProduct(product);
                orderItem.setQuantity(quantity);
                orderItem.setPriceAtPurchase(product.getPrice());
                orderItem.setProductNameAtPurchase(product.getName());
                order.addOrderItem(orderItem);

                totalOrderPrice = totalOrderPrice.add(
                        product.getPrice().multiply(BigDecimal.valueOf(quantity)));
            }

            order.setTotalAmount(totalOrderPrice);
            return orderRepository.save(order);
        });

        if (pendingOrder == null) {
            throw new IllegalStateException("Failed to initialize order.");
        }

        // External gateway call OUTSIDE any database transaction
        String razorpayOrderId;
        try {
            long amountInPaise = CheckoutResponseDTO.toPaise(pendingOrder.getTotalAmount());

            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountInPaise);
            orderRequest.put("currency", "INR");
            orderRequest.put("receipt", "order_" + pendingOrder.getId());

            com.razorpay.Order razorpayOrder = razorpayClient.orders.create(orderRequest);
            if (razorpayOrder == null) {
                throw new IllegalStateException("Payment gateway returned a null order response.");
            }
            Object rawId = razorpayOrder.get("id");
            razorpayOrderId = (rawId instanceof String id) ? id : null;
            if (isBlank(razorpayOrderId)) {
                throw new IllegalStateException("Payment gateway returned an empty order ID.");
            }
            log.info("Razorpay order created successfully: {}", razorpayOrderId);
        } catch (Exception e) {
            log.error("Failed to create Razorpay order for local Order ID {}. Restoring reserved stock.",
                    pendingOrder.getId(), e);
            cancelAndRestoreStockSafely(pendingOrder.getId());
            throw new IllegalStateException("Could not initiate payment gateway. Please try again.");
        }

        // TX 2: Attach Razorpay Order ID only if the order is still PENDING; roll back reserved stock on failure
        final String gatewayOrderId = razorpayOrderId;
        Order finalizedOrder;
        try {
            finalizedOrder = transactionTemplate.execute(status -> {
                Order order = orderRepository.findById(pendingOrder.getId())
                        .orElseThrow(() -> new IllegalStateException("Order not found after payment initialization."));
                if (order.getStatus() != Order.OrderStatus.PENDING) {
                    throw new IllegalStateException(
                            "Order expired while initializing payment. Please try again.");
                }
                order.setRazorpayOrderId(gatewayOrderId);
                return orderRepository.save(order);
            });
            if (finalizedOrder == null) {
                throw new IllegalStateException("Failed to finalize order after payment initialization.");
            }
        } catch (IllegalStateException e) {
            log.error("Failed to finalize local Order ID {} (Razorpay order ID {}): {}",
                    pendingOrder.getId(), gatewayOrderId, e.getMessage());
            cancelAndRestoreStockSafely(pendingOrder.getId());
            throw e;
        } catch (Exception e) {
            log.error("Failed to attach Razorpay order ID {} to local Order ID {}. Restoring reserved stock.",
                    gatewayOrderId, pendingOrder.getId(), e);
            cancelAndRestoreStockSafely(pendingOrder.getId());
            throw new IllegalStateException("Could not finalize payment initialization. Please try again.");
        }

        log.info("Checkout initialized! Order ID {} created with status PENDING.", finalizedOrder.getId());
        return finalizedOrder;
    }

    @Transactional(noRollbackFor = LatePaymentException.class)
    public OrderResponseDTO verifyRazorpayPayment(PaymentVerificationDTO request, String requesterEmail) {
        if (request == null || isBlank(request.getRazorpayOrderId())
                || isBlank(request.getRazorpayPaymentId()) || isBlank(request.getRazorpaySignature())) {
            throw new IllegalArgumentException("Razorpay order ID, payment ID, and signature are required.");
        }
        if (isBlank(requesterEmail)) {
            throw new AccessDeniedException("Authenticated user email is required.");
        }
        if (isBlank(razorpayKeySecret)) {
            throw new IllegalStateException("Payment gateway secret is not configured.");
        }

        String razorpayOrderId = request.getRazorpayOrderId();
        String razorpayPaymentId = request.getRazorpayPaymentId();
        String razorpaySignature = request.getRazorpaySignature();

        log.info("Verifying Razorpay payment for Order ID: {}", razorpayOrderId);

        boolean isValid;
        try {
            JSONObject options = new JSONObject();
            options.put("razorpay_order_id", razorpayOrderId);
            options.put("razorpay_payment_id", razorpayPaymentId);
            options.put("razorpay_signature", razorpaySignature);

            isValid = Utils.verifyPaymentSignature(options, razorpayKeySecret);
        } catch (RazorpayException e) {
            log.error("Razorpay signature verification error for {}", razorpayOrderId, e);
            throw new IllegalStateException("Unable to verify payment signature.");
        }

        if (!isValid) {
            log.error("Payment verification failed! Invalid signature for Razorpay Order: {}", razorpayOrderId);
            throw new IllegalStateException("Payment verification failed. Invalid signature.");
        }

        Order order = orderRepository.findByRazorpayOrderId(razorpayOrderId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Order not found for Razorpay ID: " + razorpayOrderId));

        String ownerEmail = requireOwnerEmail(order);
        if (!ownerEmail.equalsIgnoreCase(requesterEmail.trim())) {
            throw new AccessDeniedException("You do not have permission to verify this payment.");
        }

        if (order.getStatus() == null) {
            throw new IllegalStateException("Order ID " + order.getId() + " has no current status.");
        }

        if (order.getStatus() == Order.OrderStatus.CANCELLED) {
            recordLatePayment(order, razorpayPaymentId);
            throw new LatePaymentException(
                    "Order expired before payment confirmation. Your payment has been recorded and will be refunded.");
        }

        if (order.getStatus() != Order.OrderStatus.PENDING) {
            log.warn("Payment already processed for local Order ID: {} (status: {})",
                    order.getId(), order.getStatus());
            return toOrderResponseDTO(order);
        }

        confirmOrderPayment(order, razorpayPaymentId, ownerEmail);
        return toOrderResponseDTO(order);
    }

    @Transactional
    WebhookOutcome handleRazorpayPaymentCaptured(String razorpayOrderId,
                                                 String razorpayPaymentId,
                                                 Long paidAmountInPaise,
                                                 String currency) {
        if (isBlank(razorpayOrderId) || isBlank(razorpayPaymentId)) {
            throw new IllegalArgumentException("Webhook payload is missing Razorpay order ID or payment ID.");
        }

        Order order = orderRepository.findByRazorpayOrderId(razorpayOrderId).orElse(null);
        if (order == null) {
            log.warn("Ignoring Razorpay webhook for unknown Razorpay Order ID: {} (Payment ID: {})",
                    razorpayOrderId, razorpayPaymentId);
            return WebhookOutcome.ORDER_NOT_FOUND;
        }

        if (order.getStatus() == null) {
            throw new IllegalStateException("Order ID " + order.getId() + " has no current status.");
        }

        if (order.getStatus() == Order.OrderStatus.CANCELLED) {
            recordLatePayment(order, razorpayPaymentId);
            return WebhookOutcome.LATE_PAYMENT_FLAGGED;
        }

        if (order.getStatus() != Order.OrderStatus.PENDING) {
            log.info("Webhook idempotent skip: Order ID {} already in status {} (existing payment: {}, incoming: {}).",
                    order.getId(), order.getStatus(), order.getRazorpayPaymentId(), razorpayPaymentId);
            return WebhookOutcome.ALREADY_PROCESSED;
        }

        long expectedPaise = CheckoutResponseDTO.toPaise(order.getTotalAmount());
        boolean amountMismatch = paidAmountInPaise != null && paidAmountInPaise != expectedPaise;
        boolean currencyMismatch = !isBlank(currency) && !"INR".equalsIgnoreCase(currency.trim());
        if (amountMismatch || currencyMismatch) {
            log.error("PAYMENT MISMATCH on webhook for Order ID {} (Razorpay Payment {}): expected {} INR, received {} {}. Flagging for manual review!",
                    order.getId(), razorpayPaymentId, expectedPaise, paidAmountInPaise, currency);
            if (isBlank(order.getRazorpayPaymentId())) {
                order.setRazorpayPaymentId(razorpayPaymentId);
            }
            order.setRefundRequired(true);
            orderRepository.save(order);
            return WebhookOutcome.AMOUNT_MISMATCH_FLAGGED;
        }

        String ownerEmail = requireOwnerEmail(order);
        confirmOrderPayment(order, razorpayPaymentId, ownerEmail);
        return WebhookOutcome.CONFIRMED;
    }

    @Transactional
    public OrderResponseDTO updateOrderStatus(Long orderId, String requestedStatus) {
        if (orderId == null || orderId <= 0) {
            throw new IllegalArgumentException("Order ID must be positive.");
        }
        if (isBlank(requestedStatus)) {
            throw new IllegalArgumentException("Order status is required.");
        }

        log.info("Admin attempting to update status for Order ID: {} to {}", orderId, requestedStatus);

        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> {
                    log.error("Order status update failed. Order ID {} not found.", orderId);
                    return new ResourceNotFoundException("Order not found with ID: " + orderId);
                });

        Order.OrderStatus currentStatus = order.getStatus();
        if (currentStatus == null) {
            throw new IllegalStateException("Order ID " + orderId + " has no current status.");
        }

        Order.OrderStatus newStatus;
        try {
            newStatus = Order.OrderStatus.valueOf(requestedStatus.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            log.warn("Invalid status requested: {}", requestedStatus);
            throw new IllegalArgumentException("Invalid status: " + requestedStatus +
                    ". Valid statuses are: PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELLED.");
        }

        if (currentStatus == newStatus) {
            return toOrderResponseDTO(order);
        }

        if (!ALLOWED_TRANSITIONS.getOrDefault(currentStatus, Set.of()).contains(newStatus)) {
            throw new IllegalStateException(
                    "Cannot transition order from " + currentStatus + " to " + newStatus + ".");
        }

        if (newStatus == Order.OrderStatus.CANCELLED) {
            restoreOrderStock(order);
        }

        order.setStatus(newStatus);
        orderRepository.save(order);
        log.info("Successfully updated Order ID {} to {}", orderId, newStatus.name());

        return toOrderResponseDTO(order);
    }

    @Transactional(readOnly = true)
    public Order getPendingOrder(String email) {
        String normalizedEmail = normalizeEmail(email);
        Order order = orderRepository.findByUserEmailAndStatus(normalizedEmail, Order.OrderStatus.PENDING)
                .orElseThrow(() -> new ResourceNotFoundException("No unpaid pending order found."));
        if (isBlank(order.getRazorpayOrderId())) {
            throw new IllegalStateException("Pending order is still initializing payment. Please wait or cancel it.");
        }
        return order;
    }

    @Transactional
    public OrderResponseDTO cancelPendingOrder(Long orderId, String requesterEmail) {
        if (orderId == null || orderId <= 0) {
            throw new IllegalArgumentException("Order ID must be positive.");
        }
        if (isBlank(requesterEmail)) {
            throw new AccessDeniedException("Authenticated user email is required.");
        }

        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with ID: " + orderId));

        String ownerEmail = requireOwnerEmail(order);
        if (!ownerEmail.equalsIgnoreCase(requesterEmail.trim())) {
            throw new AccessDeniedException("You do not have permission to cancel this order.");
        }

        if (order.getStatus() != Order.OrderStatus.PENDING) {
            throw new IllegalStateException(
                    "Only PENDING orders can be cancelled by the customer. Current status: " + order.getStatus());
        }

        restoreOrderStock(order);
        order.setStatus(Order.OrderStatus.CANCELLED);
        orderRepository.save(order);

        log.info("Customer {} cancelled pending Order ID {}. Stock restored.", requesterEmail, orderId);
        return toOrderResponseDTO(order);
    }

    @Transactional
    boolean cancelExpiredOrder(Long orderId) {
        if (orderId == null || orderId <= 0) {
            return false;
        }
        Order order = orderRepository.findWithItemsById(orderId).orElse(null);
        if (order == null || order.getStatus() != Order.OrderStatus.PENDING) {
            return false;
        }
        restoreOrderStock(order);
        order.setStatus(Order.OrderStatus.CANCELLED);
        orderRepository.save(order);
        return true;
    }

    @Transactional(readOnly = true)
    public List<OrderResponseDTO> getOrderHistory(String email) {
        String normalizedEmail = normalizeEmail(email);
        log.debug("Fetching order history for user: {}", normalizedEmail);

        return orderRepository.findCompleteOrderHistoryByEmail(normalizedEmail).stream()
                .map(this::toOrderResponseDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponseDTO getOrderById(Long orderId, String requesterEmail, boolean isAdmin) {
        if (orderId == null || orderId <= 0) {
            throw new IllegalArgumentException("Order ID must be positive.");
        }
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with ID: " + orderId));

        if (!isAdmin) {
            String ownerEmail = requireOwnerEmail(order);
            if (isBlank(requesterEmail) || !ownerEmail.equalsIgnoreCase(requesterEmail.trim())) {
                throw new AccessDeniedException("You do not have permission to view this order.");
            }
        }
        return toOrderResponseDTO(order);
    }

    @Transactional(readOnly = true)
    public PagedResponseDTO<OrderResponseDTO> getAllOrdersForAdmin(String status, int pageNo, int pageSize) {
        int safePageNo = Math.max(pageNo, 0);
        int safePageSize = Math.min(Math.max(pageSize, 1), 50);
        Pageable pageable = PageRequest.of(
                safePageNo,
                safePageSize,
                Sort.by(Sort.Order.desc("orderDate"), Sort.Order.desc("id"))
        );

        Page<Long> idPage;
        if (!isBlank(status)) {
            Order.OrderStatus parsedStatus;
            try {
                parsedStatus = Order.OrderStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Invalid status filter: " + status);
            }
            idPage = orderRepository.findOrderIdsByStatus(parsedStatus, pageable);
        } else {
            idPage = orderRepository.findAllOrderIds(pageable);
        }

        if (idPage.isEmpty()) {
            return PagedResponseDTO.from(idPage, List.of());
        }

        List<OrderResponseDTO> content = orderRepository.findAllWithDetailsByIdIn(idPage.getContent()).stream()
                .map(this::toOrderResponseDTO)
                .toList();

        return PagedResponseDTO.from(idPage, content);
    }

    // -- Helper Methods --

    private void cancelAndRestoreStockSafely(Long orderId) {
        try {
            transactionTemplate.executeWithoutResult(status -> {
                Order order = orderRepository.findWithItemsById(orderId).orElse(null);
                if (order == null || order.getStatus() != Order.OrderStatus.PENDING) {
                    return;
                }
                restoreOrderStock(order);
                order.setStatus(Order.OrderStatus.CANCELLED);
                orderRepository.save(order);
            });
        } catch (Exception rollbackEx) {
            log.error("Compensating stock rollback failed for Order ID {}. Scheduler will retry.",
                    orderId, rollbackEx);
        }
    }

    private void restoreOrderStock(Order order) {
        List<OrderItem> items = order.getOrderItems();
        if (items == null || items.isEmpty()) {
            return;
        }

        Map<Long, Integer> restoreQuantities = new TreeMap<>();
        for (OrderItem item : items) {
            if (item == null || item.getProduct() == null || item.getProduct().getId() == null) {
                throw new IllegalStateException("Order ID " + order.getId() + " contains an item with a missing product.");
            }
            if (item.getQuantity() == null || item.getQuantity() <= 0) {
                continue;
            }
            restoreQuantities.merge(item.getProduct().getId(), item.getQuantity(), Math::addExact);
        }

        for (Map.Entry<Long, Integer> entry : restoreQuantities.entrySet()) {
            int updatedRows = productRepository.incrementStock(entry.getKey(), entry.getValue());
            if (updatedRows == 0) {
                throw new IllegalStateException("Product not found while restoring stock: " + entry.getKey());
            }
        }
    }

    private void confirmOrderPayment(Order order, String razorpayPaymentId, String ownerEmail) {
        order.setStatus(Order.OrderStatus.PROCESSING);
        order.setRazorpayPaymentId(razorpayPaymentId);
        orderRepository.save(order);

        final Long confirmedOrderId = order.getId();
        final BigDecimal confirmedTotal = order.getTotalAmount();
        final String confirmedAddress = order.getShippingAddress();

        Runnable postCommitActions = () -> {
            try {
                cartService.clearCart(ownerEmail);
            } catch (Exception e) {
                log.error("Payment confirmed for Order ID {}, but failed to clear Redis cart for {}.",
                        confirmedOrderId, ownerEmail, e);
            }
            try {
                emailService.sendOrderConfirmationMail(
                        ownerEmail, confirmedOrderId, confirmedTotal, confirmedAddress);
            } catch (Exception e) {
                log.error("Payment confirmed for Order ID {}, but failed to dispatch confirmation email to {}.",
                        confirmedOrderId, ownerEmail, e);
            }
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    postCommitActions.run();
                }
            });
        } else {
            postCommitActions.run();
        }

        log.info("Payment confirmed for local Order ID: {}. Post-commit cart cleanup & email scheduled.", confirmedOrderId);
    }

    private void recordLatePayment(Order order, String razorpayPaymentId) {
        log.error("LATE PAYMENT RECEIVED for cancelled Order ID {} (Razorpay Order: {}, Razorpay Payment: {}). Flagging for refund!",
                order.getId(), order.getRazorpayOrderId(), razorpayPaymentId);

        if (isBlank(order.getRazorpayPaymentId())) {
            order.setRazorpayPaymentId(razorpayPaymentId);
        } else if (!order.getRazorpayPaymentId().equals(razorpayPaymentId)) {
            log.error("Multiple late Razorpay Payment IDs seen for cancelled Order ID {}: existing={}, incoming={}",
                    order.getId(), order.getRazorpayPaymentId(), razorpayPaymentId);
        }
        order.setRefundRequired(true);
        orderRepository.save(order);
    }

    private String requireOwnerEmail(Order order) {
        if (order.getUser() == null || isBlank(order.getUser().getEmail())) {
            throw new IllegalStateException("Order ID " + order.getId() + " is missing an associated owner email.");
        }
        return order.getUser().getEmail();
    }

    private OrderItemResponseDTO toOrderItemResponseDTO(OrderItem orderItem) {
        OrderItemResponseDTO itemDto = new OrderItemResponseDTO();
        Product product = orderItem.getProduct();
        itemDto.setProductId(product != null ? product.getId() : null);

        String name = !isBlank(orderItem.getProductNameAtPurchase())
                ? orderItem.getProductNameAtPurchase()
                : (product != null ? product.getName() : "Unavailable product");
        itemDto.setProductName(name);
        itemDto.setImageUrl(product != null ? product.getImageUrl() : null);

        Integer quantity = orderItem.getQuantity();
        BigDecimal priceAtPurchase = orderItem.getPriceAtPurchase();
        BigDecimal subTotal = (priceAtPurchase != null && quantity != null)
                ? priceAtPurchase.multiply(BigDecimal.valueOf(quantity))
                : BigDecimal.ZERO;

        itemDto.setQuantity(quantity);
        itemDto.setPriceAtPurchase(priceAtPurchase);
        itemDto.setSubTotal(subTotal);
        return itemDto;
    }

    private OrderResponseDTO toOrderResponseDTO(Order order) {
        List<OrderItemResponseDTO> items = (order.getOrderItems() == null)
                ? List.of()
                : order.getOrderItems().stream()
                .filter(Objects::nonNull)
                .map(this::toOrderItemResponseDTO)
                .toList();

        OrderResponseDTO dto = new OrderResponseDTO(
                order.getId(),
                order.getOrderDate(),
                order.getTotalAmount(),
                order.getStatus() != null ? order.getStatus().name() : null,
                items
        );
        dto.setShippingAddress(order.getShippingAddress());
        dto.setRazorpayOrderId(order.getRazorpayOrderId());
        dto.setRazorpayPaymentId(order.getRazorpayPaymentId());
        dto.setCustomerEmail(order.getUser() != null ? order.getUser().getEmail() : null);
        dto.setRefundRequired(order.isRefundRequired());
        return dto;
    }

    private String normalizeEmail(String email) {
        if (isBlank(email)) {
            throw new IllegalArgumentException("User email is required.");
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
