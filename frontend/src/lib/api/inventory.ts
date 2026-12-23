import { apiClient } from "@/lib/api/client";
import type { PagedResponseDTO } from "@/types/api";
import type {
  AdminProductSearchParams,
  CategoryRequestDTO,
  CategoryResponseDTO,
  ProductRequestDTO,
  ProductResponseDTO,
  ProductSearchParams,
} from "@/types/inventory";

export const inventoryApi = {
  // Public
  getCategories: () =>
    apiClient.get<CategoryResponseDTO[]>("/inventory/categories"),

  getProducts: () =>
    apiClient.get<ProductResponseDTO[]>("/inventory/products"),

  getProductById: (id: number) =>
    apiClient.get<ProductResponseDTO>(`/inventory/products/${id}`),

  searchProducts: (params: ProductSearchParams = {}) =>
    apiClient.get<PagedResponseDTO<ProductResponseDTO>>(
      "/inventory/products/search",
      {
        query: {
          keyword: params.keyword?.trim() || undefined,
          minPrice: params.minPrice,
          maxPrice: params.maxPrice,
          categoryId: params.categoryId,
          inStock: params.inStock ? true : undefined,
          pageNo: params.pageNo,
          pageSize: params.pageSize,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
        },
      }
    ),

  // Admin Category CRUD
  createCategory: (payload: CategoryRequestDTO) =>
    apiClient.post<CategoryResponseDTO>("/inventory/categories", payload),

  updateCategory: (id: number, payload: CategoryRequestDTO) =>
    apiClient.put<CategoryResponseDTO>(`/inventory/categories/${id}`, payload),

  deleteCategory: (id: number) =>
    apiClient.delete<void>(`/inventory/categories/${id}`),

  // Admin Product Reads & Mutations
  getAdminProducts: (includeInactive = true) =>
    apiClient.get<ProductResponseDTO[]>("/inventory/admin/products", {
      query: { includeInactive },
    }),

  getAdminProductById: (id: number) =>
    apiClient.get<ProductResponseDTO>(`/inventory/admin/products/${id}`),

  searchAdminProducts: (params: AdminProductSearchParams = {}) =>
    apiClient.get<PagedResponseDTO<ProductResponseDTO>>(
      "/inventory/admin/products/search",
      {
        query: {
          keyword: params.keyword?.trim() || undefined,
          minPrice: params.minPrice,
          maxPrice: params.maxPrice,
          categoryId: params.categoryId,
          inStock: params.inStock ? true : undefined,
          includeInactive: params.includeInactive ?? true,
          pageNo: params.pageNo,
          pageSize: params.pageSize,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
        },
      }
    ),

  createProduct: (payload: ProductRequestDTO) =>
    apiClient.post<ProductResponseDTO>("/inventory/products", payload),

  updateProduct: (id: number, payload: ProductRequestDTO) =>
    apiClient.put<ProductResponseDTO>(`/inventory/products/${id}`, payload),

  archiveProduct: (id: number) =>
    apiClient.delete<ProductResponseDTO>(`/inventory/products/${id}`),

  restoreProduct: (id: number) =>
    apiClient.patch<ProductResponseDTO>(`/inventory/products/${id}/restore`),
};
