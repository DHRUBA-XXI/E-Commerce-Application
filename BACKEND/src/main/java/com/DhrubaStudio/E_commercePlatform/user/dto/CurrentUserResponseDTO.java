package com.DhrubaStudio.E_commercePlatform.user.dto;

public class CurrentUserResponseDTO {

    private Long id;
    private String email;
    private String phoneNumber;
    private String role;
    private String firstName;
    private String lastName;
    private String shippingAddress;
    private boolean profileComplete;

    public CurrentUserResponseDTO() {}

    public CurrentUserResponseDTO(Long id, String email, String phoneNumber, String role,
                                  String firstName, String lastName, String shippingAddress,
                                  boolean profileComplete) {
        this.id = id;
        this.email = email;
        this.phoneNumber = phoneNumber;
        this.role = role;
        this.firstName = firstName;
        this.lastName = lastName;
        this.shippingAddress = shippingAddress;
        this.profileComplete = profileComplete;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }

    public String getShippingAddress() { return shippingAddress; }
    public void setShippingAddress(String shippingAddress) { this.shippingAddress = shippingAddress; }

    public boolean isProfileComplete() { return profileComplete; }
    public void setProfileComplete(boolean profileComplete) { this.profileComplete = profileComplete; }
}
