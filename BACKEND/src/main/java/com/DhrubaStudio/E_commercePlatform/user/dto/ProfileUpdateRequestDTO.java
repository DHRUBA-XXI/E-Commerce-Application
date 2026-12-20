package com.DhrubaStudio.E_commercePlatform.user.dto;

import jakarta.validation.constraints.Size;

public class ProfileUpdateRequestDTO {

    @Size(max = 100, message = "First name cannot exceed 100 characters")
    private String firstName;

    @Size(max = 100, message = "Last name cannot exceed 100 characters")
    private String lastName;

    @Size(max = 400, message = "Shipping address cannot exceed 400 characters")
    private String shippingAddress;

    public ProfileUpdateRequestDTO() {}

    public ProfileUpdateRequestDTO(String firstName, String lastName, String shippingAddress) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.shippingAddress = shippingAddress;
    }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }

    public String getShippingAddress() { return shippingAddress; }
    public void setShippingAddress(String shippingAddress) { this.shippingAddress = shippingAddress; }
}
