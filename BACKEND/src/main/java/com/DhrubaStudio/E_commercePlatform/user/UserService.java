package com.DhrubaStudio.E_commercePlatform.user;

import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.user.dto.CurrentUserResponseDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.ProfileUpdateRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.RegisterRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.UserResponseDTO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Slf4j
@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserResponseDTO registerCustomer(RegisterRequestDTO request) {
        if (request == null || isBlank(request.getEmail())
                || isBlank(request.getPhoneNumber()) || isBlank(request.getPassword())) {
            throw new IllegalArgumentException("Email, phone number, and password are required.");
        }
        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        String normalizedPhone = request.getPhoneNumber().trim();

        log.info("Attempting to register new customer with email: {}", normalizedEmail);

        if (userRepository.existsByEmail(normalizedEmail)) {
            log.warn("Registration failed. Email {} is already in use.", normalizedEmail);
            throw new IllegalStateException("A user with this email already exists.");
        }
        if (userRepository.existsByPhoneNumber(normalizedPhone)) {
            log.warn("Registration failed. Phone number {} is already in use.", normalizedPhone);
            throw new IllegalStateException("A user with this contact number already exists.");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPhoneNumber(normalizedPhone);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(User.Role.CUSTOMER);

        CustomerProfile newProfile = new CustomerProfile();
        newProfile.setUser(user);
        user.setCustomerProfile(newProfile);

        User saved = userRepository.save(user);
        log.info("Registered new customer with ID: {}", saved.getId());

        return new UserResponseDTO(
                saved.getId(),
                saved.getEmail(),
                saved.getPhoneNumber(),
                saved.getRole().name()
        );
    }

    @Transactional
    public CurrentUserResponseDTO updateCustomerProfile(String email, ProfileUpdateRequestDTO request) {
        String normalizedEmail = normalizeEmail(email);
        if (request == null) {
            throw new IllegalArgumentException("Profile update payload is required.");
        }
        log.info("Updating profile details for user: {}", normalizedEmail);

        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + normalizedEmail));

        CustomerProfile profile = user.getCustomerProfile();
        if (profile == null) {
            profile = new CustomerProfile();
            profile.setUser(user);
            user.setCustomerProfile(profile);
        }

        if (!isBlank(request.getFirstName())) {
            profile.setFirstName(request.getFirstName().trim());
        }
        if (!isBlank(request.getLastName())) {
            profile.setLastName(request.getLastName().trim());
        }
        if (!isBlank(request.getShippingAddress())) {
            profile.setShippingAddress(request.getShippingAddress().trim());
        }

        User updated = userRepository.save(user);
        log.info("Updated profile for user: {}", normalizedEmail);
        return toCurrentUserResponseDTO(updated);
    }

    @Transactional(readOnly = true)
    public CurrentUserResponseDTO getCurrentUser(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + normalizedEmail));
        return toCurrentUserResponseDTO(user);
    }

    private CurrentUserResponseDTO toCurrentUserResponseDTO(User user) {
        CustomerProfile profile = user.getCustomerProfile();
        String firstName = profile != null ? profile.getFirstName() : null;
        String lastName = profile != null ? profile.getLastName() : null;
        String shippingAddress = profile != null ? profile.getShippingAddress() : null;
        boolean complete = profile != null && profile.isProfileComplete();

        return new CurrentUserResponseDTO(
                user.getId(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getRole().name(),
                firstName,
                lastName,
                shippingAddress,
                complete
        );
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
