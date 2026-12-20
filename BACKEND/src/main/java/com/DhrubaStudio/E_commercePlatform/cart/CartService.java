package com.DhrubaStudio.E_commercePlatform.cart;

import com.DhrubaStudio.E_commercePlatform.cart.dto.CartItemDTO;
import com.DhrubaStudio.E_commercePlatform.cart.dto.CartResponseDTO;
import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.inventory.Product;
import com.DhrubaStudio.E_commercePlatform.inventory.ProductRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.HashSet;
import java.util.Set;

@Slf4j
@Service
public class CartService {

    private final CartRepository cartRepository;
    private final ProductRepository productRepository;

    public CartService(CartRepository cartRepository, ProductRepository productRepository) {
        this.cartRepository = cartRepository;
        this.productRepository = productRepository;
    }

    public Cart getCart(String userEmail) {
        String key = normalizeEmail(userEmail);
        log.debug("Fetching cart for user: {}", key);
        return cartRepository.findById(key).orElseGet(() -> {
            log.debug("No existing cart found for user: {}. Creating a new one.", key);
            return new Cart(key);
        });
    }

    public Cart addItemToCart(String userEmail, Long productId, Integer quantity) {
        String key = normalizeEmail(userEmail);
        requirePositiveProductId(productId);
        if (quantity == null || quantity <= 0) {
            throw new IllegalArgumentException("Quantity must be at least 1.");
        }

        log.info("Adding item to cart for user: {}. Product ID: {}, Quantity: {}", key, productId, quantity);

        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        if (!product.isActive()) {
            throw new ResourceNotFoundException("Product is no longer available with ID: " + productId);
        }

        int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
        Cart cart = getCart(key);

        long existingQuantity = 0L;
        for (CartItem item : cart.getItems()) {
            if (item != null && Objects.equals(item.getProductId(), productId)
                    && item.getQuantity() != null && item.getQuantity() > 0) {
                try {
                    existingQuantity = Math.addExact(existingQuantity, (long) item.getQuantity());
                } catch (ArithmeticException e) {
                    throw new IllegalStateException("Only " + availableStock
                            + " unit(s) available for " + product.getName() + ".");
                }
            }
        }

        long updatedQuantity;
        try {
            updatedQuantity = Math.addExact(existingQuantity, (long) quantity);
        } catch (ArithmeticException e) {
            throw new IllegalStateException("Only " + availableStock
                    + " unit(s) available for " + product.getName() + ".");
        }

        if (updatedQuantity > availableStock) {
            throw new IllegalStateException("Only " + availableStock
                    + " unit(s) available for " + product.getName() + ".");
        }

        int safeQuantity = Math.toIntExact(updatedQuantity);
        upsertConsolidatedItem(cart, productId, safeQuantity);
        return cartRepository.save(cart);
    }

    public Cart updateItemQuantity(String userEmail, Long productId, Integer quantity) {
        String key = normalizeEmail(userEmail);
        requirePositiveProductId(productId);
        if (quantity == null || quantity < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative.");
        }
        if (quantity == 0) {
            return removeItemFromCart(key, productId);
        }

        Cart cart = getCart(key);
        boolean existsInCart = cart.getItems().stream()
                .anyMatch(item -> item != null && Objects.equals(item.getProductId(), productId));
        if (!existsInCart) {
            throw new ResourceNotFoundException("Product is not in your cart: " + productId);
        }

        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        if (!product.isActive()) {
            throw new ResourceNotFoundException("Product is no longer available with ID: " + productId);
        }

        int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
        if (quantity > availableStock) {
            throw new IllegalStateException("Only " + availableStock
                    + " unit(s) available for " + product.getName() + ".");
        }

        upsertConsolidatedItem(cart, productId, quantity);
        return cartRepository.save(cart);
    }

    public Cart removeItemFromCart(String userEmail, Long productId) {
        String key = normalizeEmail(userEmail);
        requirePositiveProductId(productId);

        Cart cart = getCart(key);
        List<CartItem> remaining = new ArrayList<>();
        boolean removed = false;

        for (CartItem item : cart.getItems()) {
            if (item == null) {
                continue;
            }
            if (Objects.equals(item.getProductId(), productId)) {
                removed = true;
            } else {
                remaining.add(item);
            }
        }

        if (!removed) {
            throw new ResourceNotFoundException("Product is not in your cart: " + productId);
        }
        if (remaining.isEmpty()) {
            clearCart(key);
            return new Cart(key);
        }
        cart.setItems(remaining);
        return cartRepository.save(cart);
    }

    public void clearCart(String userEmail) {
        String key = normalizeEmail(userEmail);
        log.info("Clearing cart for user: {}", key);
        cartRepository.deleteById(key);
    }

    public CartResponseDTO getCartResponse(String userEmail) {
        return getCartResponse(getCart(userEmail));
    }

    public CartResponseDTO getCartResponse(Cart cart) {
        if (cart == null || cart.getItems().isEmpty()) {
            return new CartResponseDTO(List.of(), BigDecimal.ZERO);
        }

        String userEmail = cart.getId();
        boolean cartModified = false;
        Map<Long, Integer> mergedQuantities = new LinkedHashMap<>();
        Set<Long> corruptedProductIds = new HashSet<>();

        for (CartItem item : cart.getItems()) {
            if (item == null || item.getProductId() == null || item.getProductId() <= 0
                    || item.getQuantity() == null || item.getQuantity() <= 0) {
                log.warn("Pruning malformed cart entry for user {}.", userEmail);
                cartModified = true;
                continue;
            }

            Long productId = item.getProductId();
            if (corruptedProductIds.contains(productId)) {
                continue;
            }
            if (mergedQuantities.containsKey(productId)) {
                cartModified = true;
            }

            try {
                mergedQuantities.merge(productId, item.getQuantity(), Math::addExact);
            } catch (ArithmeticException e) {
                log.warn("Pruning product ID {} from cart of user {} due to quantity overflow.", productId, userEmail);
                corruptedProductIds.add(productId);
                mergedQuantities.remove(productId);
                cartModified = true;
            }
        }


        if (mergedQuantities.isEmpty()) {
            if (cartModified && userEmail != null && !userEmail.isBlank()) {
                clearCart(userEmail);
            }
            return new CartResponseDTO(List.of(), BigDecimal.ZERO);
        }

        Map<Long, Product> productsById = productRepository.findAllById(mergedQuantities.keySet()).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity(), (first, second) -> first));

        List<CartItemDTO> itemDTOs = new ArrayList<>();
        List<CartItem> validItems = new ArrayList<>();
        BigDecimal cartTotal = BigDecimal.ZERO;

        for (Map.Entry<Long, Integer> entry : mergedQuantities.entrySet()) {
            Long productId = entry.getKey();
            int quantity = entry.getValue();

            Product product = productsById.get(productId);
            if (product == null || !product.isActive() || product.getPrice() == null) {
                log.warn("Pruning unavailable product ID {} from cart of user {}.", productId, userEmail);
                cartModified = true;
                continue;
            }

            int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            validItems.add(new CartItem(productId, quantity));

            BigDecimal subTotal = product.getPrice().multiply(BigDecimal.valueOf(quantity));
            cartTotal = cartTotal.add(subTotal);

            itemDTOs.add(new CartItemDTO(
                    product.getId(),
                    product.getName(),
                    product.getImageUrl(),
                    product.getPrice(),
                    quantity,
                    availableStock,
                    subTotal
            ));
        }

        if (cartModified && userEmail != null && !userEmail.isBlank()) {
            if (validItems.isEmpty()) {
                clearCart(userEmail);
            } else {
                cart.setItems(validItems);
                cartRepository.save(cart);
            }
        }

        log.debug("Calculated cart total for user {}: Rs {}", userEmail, cartTotal);
        return new CartResponseDTO(itemDTOs, cartTotal);
    }

    private void upsertConsolidatedItem(Cart cart, Long productId, int quantity) {
        List<CartItem> updated = new ArrayList<>();
        boolean replaced = false;

        for (CartItem item : cart.getItems()) {
            if (item == null) {
                continue;
            }
            if (Objects.equals(item.getProductId(), productId)) {
                if (!replaced) {
                    updated.add(new CartItem(productId, quantity));
                    replaced = true;
                }
            } else {
                updated.add(item);
            }
        }

        if (!replaced) {
            updated.add(new CartItem(productId, quantity));
        }
        cart.setItems(updated);
    }

    private String normalizeEmail(String userEmail) {
        if (userEmail == null || userEmail.isBlank()) {
            throw new IllegalArgumentException("User email is required.");
        }
        return userEmail.trim().toLowerCase(Locale.ROOT);
    }

    private void requirePositiveProductId(Long productId) {
        if (productId == null || productId <= 0) {
            throw new IllegalArgumentException("Product ID must be positive.");
        }
    }
}
