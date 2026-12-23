import Link from "next/link";
import { PackageSearch } from "lucide-react";
import {
  getCategoriesServer,
  searchProductsServer,
} from "@/lib/api/inventory.server";
import {
  buildCatalogHref,
  parseCatalogSearchParams,
  type RawSearchParams,
} from "@/lib/inventory/searchParams";
import { CatalogFilters } from "@/components/storefront/CatalogFilters";
import { PaginationControls } from "@/components/storefront/PaginationControls";
import { ProductCard } from "@/components/storefront/ProductCard";

interface ProductsPageProps {
  searchParams: Promise<RawSearchParams>;
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const rawParams = await searchParams;
  const current = parseCatalogSearchParams(rawParams);

  const [categories, pagedProducts] = await Promise.all([
    getCategoriesServer(),
    searchProductsServer({
      keyword: current.keyword || undefined,
      categoryId: current.categoryId,
      minPrice: current.minPrice,
      maxPrice: current.maxPrice,
      inStock: current.inStock,
      pageNo: current.pageNo,
      pageSize: current.pageSize,
      sortBy: current.sortBy,
      sortDir: current.sortDir,
    }),
  ]);

  const activeCategory = current.categoryId
    ? categories.find((c) => c.id === current.categoryId)
    : undefined;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            {activeCategory ? activeCategory.name : "All Products"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeCategory
              ? activeCategory.description
              : "Search, filter, and browse every available item in MaitraStore."}
          </p>
        </div>
        <p className="text-sm font-medium text-slate-700">
          {pagedProducts.totalElements}{" "}
          {pagedProducts.totalElements === 1 ? "product" : "products"} found
        </p>
      </div>

      {/* Filter & Sort Controls */}
      <CatalogFilters categories={categories} current={current} />

      {/* Product Grid or Empty State */}
      {pagedProducts.content.length > 0 ? (
        <>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pagedProducts.content.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <PaginationControls
            pageNumber={pagedProducts.pageNumber}
            totalPages={pagedProducts.totalPages}
            totalElements={pagedProducts.totalElements}
            getPageHref={(nextPage) =>
              buildCatalogHref({
                keyword: current.keyword || undefined,
                categoryId: current.categoryId,
                minPrice: current.minPrice,
                maxPrice: current.maxPrice,
                inStock: current.inStock,
                sortBy: current.sortBy,
                sortDir: current.sortDir,
                pageNo: nextPage,
                pageSize: current.pageSize,
              })
            }
          />
        </>
      ) : (
        <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <PackageSearch
            className="h-12 w-12 text-slate-400"
            aria-hidden="true"
          />
          <h2 className="mt-4 text-lg font-bold text-slate-950">
            No matching products found
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Try adjusting your search keyword, widening your price range, or
            clearing active filters.
          </p>
          <Link
            href="/products"
            className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Clear all filters
          </Link>
        </div>
      )}
    </section>
  );
}
