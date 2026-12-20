package com.DhrubaStudio.E_commercePlatform.inventory;

import com.DhrubaStudio.E_commercePlatform.common.dto.PagedResponseDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.CategoryRequestDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.CategoryResponseDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.ProductRequestDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.ProductResponseDTO;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/inventory")
@Validated
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    // --- Categories ---

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryResponseDTO>> getAllCategories() {
        return ResponseEntity.ok(inventoryService.getAllCategories());
    }

    @PostMapping("/categories")
    public ResponseEntity<CategoryResponseDTO> createCategory(@Valid @RequestBody CategoryRequestDTO request) {
        return new ResponseEntity<>(inventoryService.createCategory(request), HttpStatus.CREATED);
    }

    @PutMapping("/categories/{id}")
    public ResponseEntity<CategoryResponseDTO> updateCategory(
            @PathVariable @Positive(message = "Category ID must be positive") Long id,
            @Valid @RequestBody CategoryRequestDTO request) {
        return ResponseEntity.ok(inventoryService.updateCategory(id, request));
    }

    @DeleteMapping("/categories/{id}")
    public ResponseEntity<Void> deleteCategory(
            @PathVariable @Positive(message = "Category ID must be positive") Long id) {
        inventoryService.deleteCategory(id);
        return ResponseEntity.noContent().build();
    }

    // --- Public Storefront Products (Active Only) ---

    @GetMapping("/products")
    public ResponseEntity<List<ProductResponseDTO>> getAllProducts() {
        return ResponseEntity.ok(inventoryService.getAllProducts(false));
    }

    @GetMapping("/products/{id}")
    public ResponseEntity<ProductResponseDTO> getProductById(
            @PathVariable @Positive(message = "Product ID must be positive") Long id) {
        return ResponseEntity.ok(inventoryService.getProductById(id, false));
    }

    @GetMapping("/products/search")
    public ResponseEntity<PagedResponseDTO<ProductResponseDTO>> searchProducts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DecimalMin(value = "0.00", message = "Minimum price cannot be negative") BigDecimal minPrice,
            @RequestParam(required = false) @DecimalMin(value = "0.00", message = "Maximum price cannot be negative") BigDecimal maxPrice,
            @RequestParam(required = false) @Positive(message = "Category ID must be positive") Long categoryId,
            @RequestParam(required = false) Boolean inStock,
            @RequestParam(defaultValue = "0") int pageNo,
            @RequestParam(defaultValue = "10") int pageSize,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir) {
        return ResponseEntity.ok(inventoryService.searchProducts(
                keyword, minPrice, maxPrice, categoryId, inStock,
                false, pageNo, pageSize, sortBy, sortDir));
    }

    // --- Admin Product Reads & Mutations (ROLE_ADMINISTRATOR) ---

    @GetMapping("/admin/products")
    public ResponseEntity<List<ProductResponseDTO>> getAllProductsForAdmin(
            @RequestParam(defaultValue = "true") boolean includeInactive) {
        return ResponseEntity.ok(inventoryService.getAllProducts(includeInactive));
    }

    @GetMapping("/admin/products/{id}")
    public ResponseEntity<ProductResponseDTO> getProductByIdForAdmin(
            @PathVariable @Positive(message = "Product ID must be positive") Long id) {
        return ResponseEntity.ok(inventoryService.getProductById(id, true));
    }

    @GetMapping("/admin/products/search")
    public ResponseEntity<PagedResponseDTO<ProductResponseDTO>> searchProductsForAdmin(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) @DecimalMin(value = "0.00", message = "Minimum price cannot be negative") BigDecimal minPrice,
            @RequestParam(required = false) @DecimalMin(value = "0.00", message = "Maximum price cannot be negative") BigDecimal maxPrice,
            @RequestParam(required = false) @Positive(message = "Category ID must be positive") Long categoryId,
            @RequestParam(required = false) Boolean inStock,
            @RequestParam(defaultValue = "true") boolean includeInactive,
            @RequestParam(defaultValue = "0") int pageNo,
            @RequestParam(defaultValue = "10") int pageSize,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir) {
        return ResponseEntity.ok(inventoryService.searchProducts(
                keyword, minPrice, maxPrice, categoryId, inStock,
                includeInactive, pageNo, pageSize, sortBy, sortDir));
    }

    @PostMapping("/products")
    public ResponseEntity<ProductResponseDTO> createProduct(@Valid @RequestBody ProductRequestDTO request) {
        return new ResponseEntity<>(inventoryService.createProduct(request), HttpStatus.CREATED);
    }

    @PutMapping("/products/{id}")
    public ResponseEntity<ProductResponseDTO> updateProduct(
            @PathVariable @Positive(message = "Product ID must be positive") Long id,
            @Valid @RequestBody ProductRequestDTO request) {
        return ResponseEntity.ok(inventoryService.updateProduct(id, request));
    }

    @DeleteMapping("/products/{id}")
    public ResponseEntity<ProductResponseDTO> deleteProduct(
            @PathVariable @Positive(message = "Product ID must be positive") Long id) {
        return ResponseEntity.ok(inventoryService.softDeleteProduct(id));
    }

    @PatchMapping("/products/{id}/restore")
    public ResponseEntity<ProductResponseDTO> restoreProduct(
            @PathVariable @Positive(message = "Product ID must be positive") Long id) {
        return ResponseEntity.ok(inventoryService.restoreProduct(id));
    }
}
