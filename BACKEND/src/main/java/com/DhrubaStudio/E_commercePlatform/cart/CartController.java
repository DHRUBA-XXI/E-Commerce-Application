package com.DhrubaStudio.E_commercePlatform.cart;

import com.DhrubaStudio.E_commercePlatform.cart.dto.CartResponseDTO;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/cart")
@Validated
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public ResponseEntity<CartResponseDTO> getMyCart(@AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(cartService.getCartResponse(userDetails.getUsername()));
    }

    @PostMapping("/addItem")
    public ResponseEntity<CartResponseDTO> addItemToCart(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestParam @Positive(message = "Product ID must be positive") Long productId,
            @RequestParam @Min(value = 1, message = "Quantity must be at least 1") Integer quantity) {
        Cart updatedCart = cartService.addItemToCart(userDetails.getUsername(), productId, quantity);
        return ResponseEntity.ok(cartService.getCartResponse(updatedCart));
    }

    @PatchMapping("/items/{productId}")
    public ResponseEntity<CartResponseDTO> updateCartItemQuantity(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable @Positive(message = "Product ID must be positive") Long productId,
            @RequestParam @Min(value = 0, message = "Quantity cannot be negative") Integer quantity) {
        Cart updatedCart = cartService.updateItemQuantity(userDetails.getUsername(), productId, quantity);
        return ResponseEntity.ok(cartService.getCartResponse(updatedCart));
    }

    @DeleteMapping("/items/{productId}")
    public ResponseEntity<CartResponseDTO> removeCartItem(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable @Positive(message = "Product ID must be positive") Long productId) {
        Cart updatedCart = cartService.removeItemFromCart(userDetails.getUsername(), productId);
        return ResponseEntity.ok(cartService.getCartResponse(updatedCart));
    }

    @DeleteMapping
    public ResponseEntity<CartResponseDTO> clearMyCart(@AuthenticationPrincipal UserDetails userDetails) {
        cartService.clearCart(userDetails.getUsername());
        return ResponseEntity.ok(new CartResponseDTO(List.of(), BigDecimal.ZERO));
    }
}
