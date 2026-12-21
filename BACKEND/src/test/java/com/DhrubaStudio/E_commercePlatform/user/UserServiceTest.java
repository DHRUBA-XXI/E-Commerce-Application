package com.DhrubaStudio.E_commercePlatform.user;

import com.DhrubaStudio.E_commercePlatform.user.dto.CurrentUserResponseDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.ProfileUpdateRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.RegisterRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.UserResponseDTO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private PasswordEncoder passwordEncoder;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, passwordEncoder);
    }

    @Test
    void registerCustomer_normalizesEmailEncodesPasswordAndCreatesProfile() {
        RegisterRequestDTO req = new RegisterRequestDTO();
        req.setEmail("  NewUser@Example.COM ");
        req.setPhoneNumber("9876543210");
        req.setPassword("SecurePass123");

        when(userRepository.existsByEmail("newuser@example.com")).thenReturn(false);
        when(userRepository.existsByPhoneNumber("9876543210")).thenReturn(false);
        when(passwordEncoder.encode("SecurePass123")).thenReturn("$2a$encoded");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(5L);
            return u;
        });

        UserResponseDTO response = userService.registerCustomer(req);

        assertThat(response.getId()).isEqualTo(5L);
        assertThat(response.getEmail()).isEqualTo("newuser@example.com");
        assertThat(response.getRole()).isEqualTo("CUSTOMER");
    }

    @Test
    void registerCustomer_rejectsDuplicateEmail() {
        RegisterRequestDTO req = new RegisterRequestDTO();
        req.setEmail("dup@example.com");
        req.setPhoneNumber("9876543210");
        req.setPassword("SecurePass123");
        when(userRepository.existsByEmail("dup@example.com")).thenReturn(true);

        assertThatThrownBy(() -> userService.registerCustomer(req))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("email already exists");
    }

    @Test
    void updateCustomerProfile_ignoresBlankFieldsAndMarksProfileComplete() {
        User user = new User();
        user.setId(5L);
        user.setEmail("user@example.com");
        user.setPhoneNumber("9876543210");
        user.setRole(User.Role.CUSTOMER);
        CustomerProfile profile = new CustomerProfile("Dhruba", null, null);
        profile.setUser(user);
        user.setCustomerProfile(profile);

        when(userRepository.findByEmail("user@example.com")).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        CurrentUserResponseDTO updated = userService.updateCustomerProfile(
                "user@example.com",
                new ProfileUpdateRequestDTO("   ", " Maitra ", " Nimta, Kolkata "));

        assertThat(updated.getFirstName()).isEqualTo("Dhruba");
        assertThat(updated.getLastName()).isEqualTo("Maitra");
        assertThat(updated.getShippingAddress()).isEqualTo("Nimta, Kolkata");
        assertThat(updated.isProfileComplete()).isTrue();
    }
}
