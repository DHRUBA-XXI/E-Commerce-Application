package com.DhrubaStudio.E_commercePlatform.user;

import com.DhrubaStudio.E_commercePlatform.user.dto.CurrentUserResponseDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.ProfileUpdateRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.RegisterRequestDTO;
import com.DhrubaStudio.E_commercePlatform.user.dto.UserResponseDTO;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    public ResponseEntity<UserResponseDTO> registerUser(@Valid @RequestBody RegisterRequestDTO request) {
        return new ResponseEntity<>(userService.registerCustomer(request), HttpStatus.CREATED);
    }

    @PatchMapping("/update-myProfile")
    public ResponseEntity<CurrentUserResponseDTO> updateMyProfile(
            @AuthenticationPrincipal UserDetails userDetails,
            @Valid @RequestBody ProfileUpdateRequestDTO request) {
        return ResponseEntity.ok(userService.updateCustomerProfile(userDetails.getUsername(), request));
    }

    @GetMapping("/me")
    public ResponseEntity<CurrentUserResponseDTO> getMyAccount(@AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(userService.getCurrentUser(userDetails.getUsername()));
    }
}
