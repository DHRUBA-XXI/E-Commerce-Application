package com.DhrubaStudio.E_commercePlatform.security;

import com.DhrubaStudio.E_commercePlatform.user.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Slf4j
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        if (email == null || email.isBlank()) {
            throw new UsernameNotFoundException("Email cannot be blank.");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        log.debug("Loading authentication projection for email: {}", normalizedEmail);

        UserRepository.AuthUserProjection user = userRepository.findAuthByEmail(normalizedEmail)
                .orElseThrow(() -> {
                    log.warn("Authentication failed. User not found with email: {}", normalizedEmail);
                    return new UsernameNotFoundException("User not found with email: " + normalizedEmail);
                });

        if (user.getPassword() == null || user.getRole() == null) {
            log.error("User {} has incomplete authentication fields (missing password or role).", normalizedEmail);
            throw new UsernameNotFoundException("User account is misconfigured.");
        }

        return org.springframework.security.core.userdetails.User.builder()
                .username(user.getEmail())
                .password(user.getPassword())
                .roles(user.getRole().name())
                .build();
    }
}
