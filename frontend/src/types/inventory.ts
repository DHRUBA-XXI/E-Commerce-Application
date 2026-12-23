export interface CategoryResponseDTO {
  id: number;
  name: string;
  description: string;
}

export interface CategoryRequestDTO {
  name: string;
  description: string;
}

export interface ProductResponseDTO {
  id: number;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: number | null;
  categoryName: string | null;
  imageUrl: string | null;
  active: boolean;
}

export interface ProductRequestDTO {
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: number;
  imageUrl?: string | null;
}

export type ProductSortField = "id" | "name" | "price" | "stockQuantity";
export type SortDirection = "asc" | "desc";

export interface ProductSearchParams {
  keyword?: string;
  minPrice?: number;
  maxPrice?: number;
  categoryId?: number;
  inStock?: boolean;
  pageNo?: number;
  pageSize?: number;
  sortBy?: ProductSortField;
  sortDir?: SortDirection;
}

export interface AdminProductSearchParams extends ProductSearchParams {
  includeInactive?: boolean;
}
