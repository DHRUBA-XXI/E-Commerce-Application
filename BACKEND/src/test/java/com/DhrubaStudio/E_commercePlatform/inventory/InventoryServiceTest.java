package com.DhrubaStudio.E_commercePlatform.inventory;

import com.DhrubaStudio.E_commercePlatform.common.dto.PagedResponseDTO;
import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.CategoryRequestDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.ProductResponseDTO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InventoryServiceTest {

    @Mock private ProductRepository productRepository;
    @Mock private CategoryRepository categoryRepository;

    private InventoryService inventoryService;

    @BeforeEach
    void setUp() {
        inventoryService = new InventoryService(productRepository, categoryRepository);
    }

    @Test
    void createCategory_rejectsDuplicateIgnoreCase() {
        when(categoryRepository.existsByNameIgnoreCase("Electronics")).thenReturn(true);

        assertThatThrownBy(() -> inventoryService.createCategory(
                new CategoryRequestDTO("  Electronics  ", "Gadgets")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already exists");

        verify(categoryRepository, never()).save(any());
    }

    @Test
    void deleteCategory_blocksWhenProductsAssigned() {
        Category cat = new Category("Kitchenware", "Home cooking");
        cat.setId(1L);
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(cat));
        when(productRepository.existsByCategoryId(1L)).thenReturn(true);

        assertThatThrownBy(() -> inventoryService.deleteCategory(1L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("products are still assigned");

        verify(categoryRepository, never()).delete(any());
    }

    @Test
    void softDeleteAndRestoreProduct_toggleActiveFlag() {
        Category cat = new Category("Kitchenware", "Home cooking");
        cat.setId(1L);
        Product product = new Product("Flask", "Steel flask", new BigDecimal("849.00"), 10, cat, null);
        product.setId(7L);

        when(productRepository.findWithCategoryByIdForUpdate(7L)).thenReturn(Optional.of(product));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductResponseDTO archived = inventoryService.softDeleteProduct(7L);
        assertThat(archived.isActive()).isFalse();

        ProductResponseDTO restored = inventoryService.restoreProduct(7L);
        assertThat(restored.isActive()).isTrue();
    }

    @Test
    void getProductById_hidesArchivedForPublicCalls() {
        when(productRepository.findWithCategoryByIdAndActiveTrue(5L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> inventoryService.getProductById(5L, false))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void searchProducts_rejectsInvalidSortAndMinGreaterThanMax() {
        assertThatThrownBy(() -> inventoryService.searchProducts(
                null, null, null, null, null, false, 0, 10, "invalidField", "asc"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Invalid sort field");

        assertThatThrownBy(() -> inventoryService.searchProducts(
                null, new BigDecimal("1000"), new BigDecimal("500"), null, null, false, 0, 10, "price", "asc"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Minimum price cannot exceed maximum price");
    }

    @Test
    void searchProducts_clampsPageParamsAndAddsIdTieBreaker() {
        when(productRepository.findAll(
                ArgumentMatchers.<Specification<Product>>any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        PagedResponseDTO<ProductResponseDTO> result = inventoryService.searchProducts(
                "flask", null, null, null, true, false, -3, 200, "price", "desc");

        assertThat(result.getContent()).isEmpty();
        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(productRepository).findAll(ArgumentMatchers.<Specification<Product>>any(), captor.capture());

        Pageable used = captor.getValue();
        assertThat(used.getPageNumber()).isZero();
        assertThat(used.getPageSize()).isEqualTo(50);
        assertThat(used.getSort().getOrderFor("price").getDirection()).isEqualTo(Sort.Direction.DESC);
        assertThat(used.getSort().getOrderFor("id").getDirection()).isEqualTo(Sort.Direction.ASC);
    }
}
