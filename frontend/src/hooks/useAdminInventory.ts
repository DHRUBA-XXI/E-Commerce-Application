"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryApi } from "@/lib/api/inventory";
import { queryKeys } from "@/lib/query/keys";
import type { PagedResponseDTO } from "@/types/api";
import type {
  AdminProductSearchParams,
  CategoryRequestDTO,
  CategoryResponseDTO,
  ProductRequestDTO,
  ProductResponseDTO,
} from "@/types/inventory";

export function useCategories(enabled = true) {
  return useQuery<CategoryResponseDTO[]>({
    queryKey: queryKeys.inventory.categories,
    queryFn: inventoryApi.getCategories,
    enabled,
    staleTime: 30_000,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation<CategoryResponseDTO, Error, CategoryRequestDTO>({
    mutationFn: inventoryApi.createCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.categories,
      });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation<
    CategoryResponseDTO,
    Error,
    { id: number; payload: CategoryRequestDTO }
  >({
    mutationFn: ({ id, payload }) => inventoryApi.updateCategory(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.categories,
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.adminProducts,
      });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, number>({
    mutationFn: inventoryApi.deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.categories,
      });
    },
  });
}

export function useAdminProductsSearch(
  params: AdminProductSearchParams,
  enabled = true
) {
  return useQuery<PagedResponseDTO<ProductResponseDTO>>({
    queryKey: [...queryKeys.inventory.adminProducts, params] as const,
    queryFn: () => inventoryApi.searchAdminProducts(params),
    enabled,
    staleTime: 10_000,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation<ProductResponseDTO, Error, ProductRequestDTO>({
    mutationFn: inventoryApi.createProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.adminProducts,
      });
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation<
    ProductResponseDTO,
    Error,
    { id: number; payload: ProductRequestDTO }
  >({
    mutationFn: ({ id, payload }) => inventoryApi.updateProduct(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.adminProducts,
      });
    },
  });
}

export function useArchiveProduct() {
  const queryClient = useQueryClient();
  return useMutation<ProductResponseDTO, Error, number>({
    mutationFn: inventoryApi.archiveProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.adminProducts,
      });
    },
  });
}

export function useRestoreProduct() {
  const queryClient = useQueryClient();
  return useMutation<ProductResponseDTO, Error, number>({
    mutationFn: inventoryApi.restoreProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inventory.adminProducts,
      });
    },
  });
}
