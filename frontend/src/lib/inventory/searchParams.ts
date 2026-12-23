import type {
  ProductSearchParams,
  ProductSortField,
  SortDirection,
} from "@/types/inventory";

export const DEFAULT_CATALOG_PAGE_SIZE = 12;

const ALLOWED_SORT_FIELDS = new Set<ProductSortField>([
  "id",
  "name",
  "price",
  "stockQuantity",
]);

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface NormalizedCatalogSearch {
  keyword: string;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  pageNo: number;
  pageSize: number;
  sortBy: ProductSortField;
  sortDir: SortDirection;
  priceRangeError?: string;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseNonNegativeNumber(raw: string | undefined): number | undefined {
  if (!raw || raw.trim() === "") return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num * 100) / 100;
}

function parsePositiveInt(raw: string | undefined): number | undefined {
  if (!raw || raw.trim() === "") return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return undefined;
  return num;
}

export function parseCatalogSearchParams(
  raw: RawSearchParams
): NormalizedCatalogSearch {
  const keyword = (firstValue(raw.keyword) ?? "").trim();
  const categoryId = parsePositiveInt(firstValue(raw.categoryId));
  let minPrice = parseNonNegativeNumber(firstValue(raw.minPrice));
  let maxPrice = parseNonNegativeNumber(firstValue(raw.maxPrice));
  const inStock = firstValue(raw.inStock) === "true";

  const rawPageNo = Number(firstValue(raw.pageNo));
  const pageNo =
    Number.isInteger(rawPageNo) && rawPageNo >= 0 ? rawPageNo : 0;

  const rawPageSize = Number(firstValue(raw.pageSize));
  const pageSize =
    Number.isInteger(rawPageSize) && rawPageSize >= 1 && rawPageSize <= 50
      ? rawPageSize
      : DEFAULT_CATALOG_PAGE_SIZE;

  const rawSortBy = firstValue(raw.sortBy) as ProductSortField | undefined;
  const sortBy: ProductSortField =
    rawSortBy && ALLOWED_SORT_FIELDS.has(rawSortBy) ? rawSortBy : "id";

  const rawSortDir = firstValue(raw.sortDir)?.toLowerCase();
  const sortDir: SortDirection = rawSortDir === "desc" ? "desc" : "asc";

  let priceRangeError: string | undefined;
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    priceRangeError = "Minimum price cannot exceed maximum price.";
    minPrice = undefined;
    maxPrice = undefined;
  }

  return {
    keyword,
    categoryId,
    minPrice,
    maxPrice,
    inStock,
    pageNo,
    pageSize,
    sortBy,
    sortDir,
    priceRangeError,
  };
}

export function buildCatalogHref(params: ProductSearchParams): string {
  const query = new URLSearchParams();

  const keyword = params.keyword?.trim();
  if (keyword) query.set("keyword", keyword);
  if (params.categoryId && params.categoryId > 0) {
    query.set("categoryId", String(params.categoryId));
  }
  if (params.minPrice !== undefined && params.minPrice >= 0) {
    query.set("minPrice", String(params.minPrice));
  }
  if (params.maxPrice !== undefined && params.maxPrice >= 0) {
    query.set("maxPrice", String(params.maxPrice));
  }
  // Backend only filters when inStock=true; omit when unchecked
  if (params.inStock) {
    query.set("inStock", "true");
  }
  if (params.sortBy && params.sortBy !== "id") {
    query.set("sortBy", params.sortBy);
  }
  if (params.sortDir && params.sortDir !== "asc") {
    query.set("sortDir", params.sortDir);
  }
  if (params.pageNo && params.pageNo > 0) {
    query.set("pageNo", String(params.pageNo));
  }
  if (params.pageSize && params.pageSize !== DEFAULT_CATALOG_PAGE_SIZE) {
    query.set("pageSize", String(params.pageSize));
  }

  const qs = query.toString();
  return qs ? `/products?${qs}` : "/products";
}
