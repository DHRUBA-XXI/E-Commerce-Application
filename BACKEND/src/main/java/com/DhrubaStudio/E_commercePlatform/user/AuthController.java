package com.DhrubaStudio.E_commercePlatform.user;

import com.DhrubaStudio.E_commercePlatform.security.JwtUtilities;
import com.DhrubaStudio.E_commercePlatform.user.dto.AuthResponseDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.CurrentUserResponseDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.LoginRequestDTO;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Locale;

@RestController
@RequestMapping("/users")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtilities jwtUtilities;
    private final UserService userService;

    public AuthController(AuthenticationManager authenticationManager,
                          JwtUtilities jwtUtilities,
                          UserService userService) {
        this.authenticationManager = authenticationManager;
        this.jwtUtilities = jwtUtilities;
        this.userService = userService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponseDTO> login(@Valid @RequestBody LoginRequestDTO loginRequest) {
        String normalizedEmail = loginRequest.getEmail().trim().toLowerCase(Locale.ROOT);
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, loginRequest.getPassword()));

        String canonicalEmail = authentication.getName();
        String jwt = jwtUtilities.generateToken(canonicalEmail);
        CurrentUserResponseDTO currentUser = userService.getCurrentUser(canonicalEmail);

        AuthResponseDTO response = new AuthResponseDTO(
                jwt, "Bearer", jwtUtilities.getExpirationMs(), currentUser);
        return ResponseEntity.ok(response);
    }
}
