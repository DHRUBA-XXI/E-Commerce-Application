import "server-only";
import { getBackendApiUrl } from "@/lib/env";
import type { PagedResponseDTO } from "@/types/api";
import type {
  CategoryResponseDTO,
  ProductResponseDTO,
  ProductSearchParams,
} from "@/types/inventory";

async function fetchPublicInventory<T>(
  path: string,
  searchParams?: URLSearchParams
): Promise<T> {
  const qs = searchParams?.toString();
  const url = `${getBackendApiUrl()}${path}${qs ? `?${qs}` : ""}`;

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(
      `Storefront inventory request failed (${response.status}) for ${path}`
    );
  }

  return (await response.json()) as T;
}

export async function getCategoriesServer(): Promise<CategoryResponseDTO[]> {
  return fetchPublicInventory<CategoryResponseDTO[]>("/inventory/categories");
}

export async function searchProductsServer(
  params: ProductSearchParams = {}
): Promise<PagedResponseDTO<ProductResponseDTO>> {
  const query = new URLSearchParams();

  if (params.keyword?.trim()) query.set("keyword", params.keyword.trim());
  if (params.minPrice !== undefined) query.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) query.set("maxPrice", String(params.maxPrice));
  if (params.categoryId !== undefined) {
    query.set("categoryId", String(params.categoryId));
  }
  if (params.inStock) query.set("inStock", "true");
  if (params.pageNo !== undefined) query.set("pageNo", String(params.pageNo));
  if (params.pageSize !== undefined) query.set("pageSize", String(params.pageSize));
  if (params.sortBy) query.set("sortBy", params.sortBy);
  if (params.sortDir) query.set("sortDir", params.sortDir);

  return fetchPublicInventory<PagedResponseDTO<ProductResponseDTO>>(
    "/inventory/products/search",
    query
  );
}

/**
 * Returns null on 404 (missing or archived product) so the route can call notFound().
 */
export async function getProductByIdServer(
  productId: number
): Promise<ProductResponseDTO | null> {
  const url = `${getBackendApiUrl()}/inventory/products/${productId}`;

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load product #${productId} (HTTP ${response.status})`
    );
  }

  return (await response.json()) as ProductResponseDTO;
}
