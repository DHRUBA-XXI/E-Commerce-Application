package com.DhrubaStudio.E_commercePlatform.cart;

import com.DhrubaStudio.E_commercePlatform.cart.dto.CartResponseDTO;
import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.inventory.Product;
import com.DhrubaStudio.E_commercePlatform.inventory.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    @Mock private CartRepository cartRepository;
    @Mock private ProductRepository productRepository;

    private CartService cartService;

    @BeforeEach
    void setUp() {
        cartService = new CartService(cartRepository, productRepository);
    }

    @Test
    void addItemToCart_mergesExistingQuantityAndSaves() {
        Product product = product(1L, "Flask", new BigDecimal("849.00"), 5, true);
        Cart existing = new Cart("user@example.com");
        existing.setItems(new ArrayList<>(List.of(new CartItem(1L, 2))));

        when(productRepository.findById(1L)).thenReturn(Optional.of(product));
        when(cartRepository.findById("user@example.com")).thenReturn(Optional.of(existing));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> inv.getArgument(0));

        Cart updated = cartService.addItemToCart(" USER@example.com ", 1L, 2);

        assertThat(updated.getItems()).hasSize(1);
        assertThat(updated.getItems().getFirst().getQuantity()).isEqualTo(4);
    }

    @Test
    void addItemToCart_rejectsArchivedProductAndExceedingStock() {
        Product archived = product(1L, "Old Flask", new BigDecimal("500.00"), 10, false);
        when(productRepository.findById(1L)).thenReturn(Optional.of(archived));

        assertThatThrownBy(() -> cartService.addItemToCart("user@example.com", 1L, 1))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("no longer available");

        Product lowStock = product(2L, "Pan", new BigDecimal("1200.00"), 3, true);
        when(productRepository.findById(2L)).thenReturn(Optional.of(lowStock));
        when(cartRepository.findById("user@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cartService.addItemToCart("user@example.com", 2L, 4))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Only 3 unit(s) available");
    }

    @Test
    void updateItemQuantity_throws404BeforeQueryingProductWhenItemMissingFromCart() {
        when(cartRepository.findById("user@example.com")).thenReturn(Optional.of(new Cart("user@example.com")));

        assertThatThrownBy(() -> cartService.updateItemQuantity("user@example.com", 999L, 1000))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("not in your cart");

        verifyNoInteractions(productRepository);
    }

    @Test
    void updateItemQuantity_zeroRemovesLastItemAndDeletesRedisCart() {
        Cart existing = new Cart("user@example.com");
        existing.setItems(new ArrayList<>(List.of(new CartItem(1L, 2))));
        when(cartRepository.findById("user@example.com")).thenReturn(Optional.of(existing));

        Cart result = cartService.updateItemQuantity("user@example.com", 1L, 0);

        assertThat(result.getItems()).isEmpty();
        verify(cartRepository).deleteById("user@example.com");
    }

    @Test
    void getCartResponse_prunesArchivedProductsAndClearsEmptyCart() {
        Cart cart = new Cart("user@example.com");
        cart.setItems(new ArrayList<>(List.of(new CartItem(1L, 1))));
        Product archived = product(1L, "Archived", new BigDecimal("500.00"), 5, false);

        when(productRepository.findAllById(anyIterable())).thenReturn(List.of(archived));

        CartResponseDTO response = cartService.getCartResponse(cart);

        assertThat(response.getItems()).isEmpty();
        assertThat(response.getCartTotal()).isEqualByComparingTo(BigDecimal.ZERO);
        verify(cartRepository).deleteById("user@example.com");
    }

    @Test
    void getCartResponse_prunesOverflowCorruptedItemAndKeepsValidItems() {
        Cart cart = new Cart("user@example.com");
        cart.setItems(new ArrayList<>(List.of(
                new CartItem(1L, Integer.MAX_VALUE),
                new CartItem(1L, 5),
                new CartItem(2L, 2)
        )));
        Product valid = product(2L, "Container Set", new BigDecimal("600.00"), 10, true);
        when(productRepository.findAllById(anyIterable())).thenReturn(List.of(valid));

        CartResponseDTO response = cartService.getCartResponse(cart);

        assertThat(response.getItems()).hasSize(1);
        assertThat(response.getItems().getFirst().getProductId()).isEqualTo(2L);
        assertThat(response.getCartTotal()).isEqualByComparingTo("1200.00");
        verify(cartRepository).save(cart);
    }

    private Product product(Long id, String name, BigDecimal price, int stock, boolean active) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setPrice(price);
        p.setStockQuantity(stock);
        p.setActive(active);
        return p;
    }
}
