package com.DhrubaStudio.E_commercePlatform.order.dto;

import jakarta.validation.constraints.NotBlank;

public class OrderStatusUpdateRequestDTO {

    @NotBlank(message = "Order status is required")
    private String status;

    public OrderStatusUpdateRequestDTO() {}

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}