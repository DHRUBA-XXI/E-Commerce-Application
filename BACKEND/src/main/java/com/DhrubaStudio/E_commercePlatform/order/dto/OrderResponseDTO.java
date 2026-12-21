package com.DhrubaStudio.E_commercePlatform.order.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public class OrderResponseDTO {

    private Long orderId;
    private Instant orderDate;
    private BigDecimal totalAmount;
    private String status;
    private String customerEmail;
    private String shippingAddress;
    private List<OrderItemResponseDTO> items;
    private String razorpayOrderId;
    private String razorpayPaymentId;
    private boolean refundRequired;

    public OrderResponseDTO() {}

    public OrderResponseDTO(Long orderId, Instant orderDate, BigDecimal totalAmount,
                            String status, List<OrderItemResponseDTO> items) {
        this.orderId = orderId;
        this.orderDate = orderDate;
        this.totalAmount = totalAmount;
        this.status = status;
        this.items = items;
    }

    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }

    public Instant getOrderDate() { return orderDate; }
    public void setOrderDate(Instant orderDate) { this.orderDate = orderDate; }

    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }

    public String getShippingAddress() { return shippingAddress; }
    public void setShippingAddress(String shippingAddress) { this.shippingAddress = shippingAddress; }

    public List<OrderItemResponseDTO> getItems() { return items; }
    public void setItems(List<OrderItemResponseDTO> items) { this.items = items; }

    public String getRazorpayOrderId() { return razorpayOrderId; }
    public void setRazorpayOrderId(String razorpayOrderId) { this.razorpayOrderId = razorpayOrderId; }

    public String getRazorpayPaymentId() { return razorpayPaymentId; }
    public void setRazorpayPaymentId(String razorpayPaymentId) { this.razorpayPaymentId = razorpayPaymentId; }

    public boolean isRefundRequired() { return refundRequired; }
    public void setRefundRequired(boolean refundRequired) { this.refundRequired = refundRequired; }
}
