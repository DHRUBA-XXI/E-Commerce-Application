package com.DhrubaStudio.E_commercePlatform.order.dto;

import com.DhrubaStudio.E_commercePlatform.order.Order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;

public class CheckoutResponseDTO {

    private Long orderId;
    private String razorpayOrderId;
    private String razorpayKeyId;
    private long amountInPaise;
    private String currency;
    private BigDecimal totalAmount;
    private String status;
    private Instant orderDate;
    private Instant expiresAt;

    public CheckoutResponseDTO() {}

    public CheckoutResponseDTO(Long orderId, String razorpayOrderId, String razorpayKeyId,
                               long amountInPaise, String currency, BigDecimal totalAmount,
                               String status, Instant orderDate, Instant expiresAt) {
        this.orderId = orderId;
        this.razorpayOrderId = razorpayOrderId;
        this.razorpayKeyId = razorpayKeyId;
        this.amountInPaise = amountInPaise;
        this.currency = currency;
        this.totalAmount = totalAmount;
        this.status = status;
        this.orderDate = orderDate;
        this.expiresAt = expiresAt;
    }

    public static long toPaise(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Order amount must be greater than zero.");
        }
        return amount.multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();
    }

    public static CheckoutResponseDTO fromOrder(Order order, String razorpayKeyId, long pendingTimeoutMinutes) {
        if (order == null) {
            throw new IllegalArgumentException("Order cannot be null.");
        }
        if (pendingTimeoutMinutes <= 0) {
            throw new IllegalArgumentException("Pending timeout minutes must be greater than zero.");
        }
        Instant orderDate = order.getOrderDate();
        Instant expiresAt = (orderDate != null)
                ? orderDate.plus(Duration.ofMinutes(pendingTimeoutMinutes))
                : null;

        return new CheckoutResponseDTO(
                order.getId(),
                order.getRazorpayOrderId(),
                razorpayKeyId,
                toPaise(order.getTotalAmount()),
                "INR",
                order.getTotalAmount(),
                order.getStatus() != null ? order.getStatus().name() : null,
                orderDate,
                expiresAt
        );
    }

    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }

    public String getRazorpayOrderId() { return razorpayOrderId; }
    public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }

    public String getRazorpayKeyId() { return razorpayKeyId; }
    public void setRazorpayKeyId(String razorpayKeyId) { this.razorpayKeyId = razorpayKeyId; }

    public long getAmountInPaise() { return amountInPaise; }
    public void setAmountInPaise(long amountInPaise) { this.amountInPaise = amountInPaise; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getOrderDate() { return orderDate; }
    public void setOrderDate(Instant orderDate) { this.orderDate = orderDate; }

    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
}
