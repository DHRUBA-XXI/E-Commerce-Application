package com.DhrubaStudio.E_commercePlatform.inventory;

import com.DhrubaStudio.E_commercePlatform.common.dto.PagedResponseDTO;
import com.DhrubaStudio.E_commercePlatform.exception.ResourceNotFoundException;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.CategoryRequestDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.CategoryResponseDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.ProductRequestDTO;
import com.DhrubaStudio.E_commercePlatform.inventory.dto.ProductResponseDTO;
import jakarta.persistence.criteria.Predicate;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Slf4j
@Service
public class InventoryService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "price", "stockQuantity");

    public InventoryService(ProductRepository productRepository, CategoryRepository categoryRepository) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
    }

    @Transactional
    public CategoryResponseDTO createCategory(CategoryRequestDTO request) {
        if (request == null || isBlank(request.getName()) || isBlank(request.getDescription())) {
            throw new IllegalArgumentException("Category name and description are required.");
        }
        String normalizedName = request.getName().trim();
        log.info("Attempting to create new category: {}", normalizedName);

        if (categoryRepository.existsByNameIgnoreCase(normalizedName)) {
            throw new IllegalStateException("Category with name '" + normalizedName + "' already exists.");
        }

        Category saved = categoryRepository.save(new Category(normalizedName, request.getDescription().trim()));
        log.info("Created category '{}' with ID: {}", saved.getName(), saved.getId());
        return toCategoryResponseDTO(saved);
    }

    @Transactional
    public CategoryResponseDTO updateCategory(Long categoryId, CategoryRequestDTO request) {
        requirePositiveId(categoryId, "Category ID");
        if (request == null || isBlank(request.getName()) || isBlank(request.getDescription())) {
            throw new IllegalArgumentException("Category name and description are required.");
        }
        String normalizedName = request.getName().trim();

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with ID: " + categoryId));

        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(normalizedName, categoryId)) {
            throw new IllegalStateException("Category with name '" + normalizedName + "' already exists.");
        }

        category.setName(normalizedName);
        category.setDescription(request.getDescription().trim());
        Category updated = categoryRepository.save(category);
        log.info("Updated category ID: {}", updated.getId());
        return toCategoryResponseDTO(updated);
    }

    @Transactional
    public void deleteCategory(Long categoryId) {
        requirePositiveId(categoryId, "Category ID");
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with ID: " + categoryId));

        if (productRepository.existsByCategoryId(categoryId)) {
            throw new IllegalStateException(
                    "Cannot delete category '" + category.getName() + "' because products are still assigned to it.");
        }

        categoryRepository.delete(category);
        log.info("Deleted category '{}' (ID: {})", category.getName(), categoryId);
    }

    @Transactional(readOnly = true)
    public List<CategoryResponseDTO> getAllCategories() {
        return categoryRepository.findAllByOrderByNameAsc().stream()
                .map(this::toCategoryResponseDTO)
                .toList();
    }

    @Transactional
    public ProductResponseDTO createProduct(ProductRequestDTO request) {
        validateProductRequest(request);
        log.info("Attempting to create new product: {}", request.getName().trim());

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Category not found with ID: " + request.getCategoryId()));

        Product product = new Product();
        product.setName(request.getName().trim());
        product.setDescription(request.getDescription().trim());
        product.setPrice(request.getPrice());
        product.setStockQuantity(request.getStockQuantity());
        product.setCategory(category);
        product.setImageUrl(normalizeOptionalUrl(request.getImageUrl()));
        product.setActive(true);

        Product saved = productRepository.save(product);
        log.info("Created product '{}' with ID: {}", saved.getName(), saved.getId());
        return toProductResponseDTO(saved);
    }

    @Transactional
    public ProductResponseDTO updateProduct(Long productId, ProductRequestDTO request) {
        requirePositiveId(productId, "Product ID");
        validateProductRequest(request);
        log.info("Attempting to update product ID: {}", productId);

        Product product = productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Category not found with ID: " + request.getCategoryId()));

        product.setName(request.getName().trim());
        product.setDescription(request.getDescription().trim());
        product.setPrice(request.getPrice());
        product.setStockQuantity(request.getStockQuantity());
        product.setCategory(category);
        product.setImageUrl(normalizeOptionalUrl(request.getImageUrl()));

        Product updated = productRepository.save(product);
        log.info("Updated product ID: {}", updated.getId());
        return toProductResponseDTO(updated);
    }

    @Transactional
    public ProductResponseDTO softDeleteProduct(Long productId) {
        requirePositiveId(productId, "Product ID");
        Product product = productRepository.findWithCategoryByIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        product.setActive(false);
        Product updated = productRepository.save(product);
        log.info("Soft-deleted (archived) product ID: {}", productId);
        return toProductResponseDTO(updated);
    }

    @Transactional
    public ProductResponseDTO restoreProduct(Long productId) {
        requirePositiveId(productId, "Product ID");
        Product product = productRepository.findWithCategoryByIdForUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        product.setActive(true);
        Product updated = productRepository.save(product);
        log.info("Restored archived product ID: {}", productId);
        return toProductResponseDTO(updated);
    }

    @Transactional(readOnly = true)
    public ProductResponseDTO getProductById(Long productId, boolean includeInactive) {
        requirePositiveId(productId, "Product ID");
        Product product = (includeInactive
                ? productRepository.findWithCategoryById(productId)
                : productRepository.findWithCategoryByIdAndActiveTrue(productId))
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));
        return toProductResponseDTO(product);
    }

    @Transactional(readOnly = true)
    public List<ProductResponseDTO> getAllProducts(boolean includeInactive) {
        List<Product> products = includeInactive
                ? productRepository.findAllByOrderByIdAsc()
                : productRepository.findAllByActiveTrueOrderByIdAsc();
        return products.stream()
                .map(this::toProductResponseDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponseDTO<ProductResponseDTO> searchProducts(String keyword, BigDecimal minPrice,
                                                               BigDecimal maxPrice, Long categoryId,
                                                               Boolean inStock, boolean includeInactive,
                                                               int pageNo, int pageSize,
                                                               String sortBy, String sortDir) {
        if (sortBy == null || !ALLOWED_SORT_FIELDS.contains(sortBy)) {
            throw new IllegalArgumentException("Invalid sort field: " + sortBy);
        }
        if (minPrice != null && minPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Minimum price cannot be negative.");
        }
        if (maxPrice != null && maxPrice.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Maximum price cannot be negative.");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new IllegalArgumentException("Minimum price cannot exceed maximum price.");
        }

        int safePageNo = Math.max(pageNo, 0);
        int safePageSize = Math.min(Math.max(pageSize, 1), 50);
        Sort.Direction direction = "desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC;

        List<Sort.Order> orders = new ArrayList<>();
        orders.add(new Sort.Order(direction, sortBy));
        if (!"id".equals(sortBy)) {
            orders.add(Sort.Order.asc("id"));
        }
        Pageable pageable = PageRequest.of(safePageNo, safePageSize, Sort.by(orders));

        Specification<Product> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (!includeInactive) {
                predicates.add(cb.isTrue(root.get("active")));
            }
            if (!isBlank(keyword)) {
                String pattern = "%" + escapeLike(keyword.trim().toLowerCase(Locale.ROOT)) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern, '\\'),
                        cb.like(cb.lower(root.get("description")), pattern, '\\')
                ));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (Boolean.TRUE.equals(inStock)) {
                predicates.add(cb.greaterThan(root.get("stockQuantity"), 0));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Product> productPage = productRepository.findAll(spec, pageable);
        List<ProductResponseDTO> content = productPage.getContent().stream()
                .map(this::toProductResponseDTO)
                .toList();

        return PagedResponseDTO.from(productPage, content);
    }

    // -- Helper Methods --

    private void validateProductRequest(ProductRequestDTO request) {
        if (request == null || isBlank(request.getName()) || isBlank(request.getDescription())) {
            throw new IllegalArgumentException("Product name and description are required.");
        }
        if (request.getPrice() == null || request.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Price must be greater than 0.");
        }
        if (request.getStockQuantity() == null || request.getStockQuantity() < 0) {
            throw new IllegalArgumentException("Stock quantity cannot be negative.");
        }
        requirePositiveId(request.getCategoryId(), "Category ID");
    }

    private void requirePositiveId(Long id, String label) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException(label + " must be positive.");
        }
    }

    private String normalizeOptionalUrl(String url) {
        if (url == null) {
            return null;
        }
        String trimmed = url.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String escapeLike(String input) {
        return input
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private CategoryResponseDTO toCategoryResponseDTO(Category category) {
        return new CategoryResponseDTO(category.getId(), category.getName(), category.getDescription());
    }

    private ProductResponseDTO toProductResponseDTO(Product product) {
        Category category = product.getCategory();
        return new ProductResponseDTO(
                product.getId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                category != null ? category.getId() : null,
                category != null ? category.getName() : null,
                product.getImageUrl(),
                product.isActive()
        );
    }
}
