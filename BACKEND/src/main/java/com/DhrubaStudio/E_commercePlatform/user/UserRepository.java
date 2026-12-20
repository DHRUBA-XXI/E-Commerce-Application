package com.DhrubaStudio.E_commercePlatform.user;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    interface AuthUserProjection {
        String getEmail();
        String getPassword();
        User.Role getRole();
    }

    Optional<AuthUserProjection> findAuthByEmail(String email);

    @EntityGraph(attributePaths = "customerProfile")
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByPhoneNumber(String phoneNumber);
}
