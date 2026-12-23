import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import {
  getProductByIdServer,
  searchProductsServer,
} from "@/lib/api/inventory.server";
import { formatINR } from "@/lib/format";
import { buildCatalogHref } from "@/lib/inventory/searchParams";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductImage } from "@/components/storefront/ProductImage";
import { ProductPurchasePanel } from "@/components/storefront/ProductPurchasePanel";
import { StockBadge } from "@/components/storefront/StockBadge";

interface ProductDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { id } = await params;
  const productId = Number(id);

  if (!Number.isInteger(productId) || productId <= 0) {
    notFound();
  }

  const product = await getProductByIdServer(productId);
  if (!product) {
    notFound();
  }

  // Fetch up to 4 related products in the same category (best-effort)
  let relatedProducts = [] as Awaited<
    ReturnType<typeof searchProductsServer>
  >["content"];

  if (product.categoryId) {
    try {
      const sameCategory = await searchProductsServer({
        categoryId: product.categoryId,
        inStock: true,
        pageNo: 0,
        pageSize: 5,
      });
      relatedProducts = sameCategory.content
        .filter((item) => item.id !== product.id)
        .slice(0, 4);
    } catch {
      relatedProducts = [];
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-slate-600"
      >
        <Link href="/" className="hover:text-slate-950 hover:underline">
          Home
        </Link>
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <Link href="/products" className="hover:text-slate-950 hover:underline">
          Products
        </Link>
        {product.categoryId && product.categoryName && (
          <>
            <ChevronRight
              className="h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Link
              href={buildCatalogHref({ categoryId: product.categoryId })}
              className="hover:text-slate-950 hover:underline"
            >
              {product.categoryName}
            </Link>
          </>
        )}
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span className="truncate font-semibold text-slate-950">
          {product.name}
        </span>
      </nav>

      {/* Main Product Card */}
      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:grid-cols-12 lg:p-10">
        {/* Product Image */}
        <div className="lg:col-span-6">
          <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <ProductImage
              src={product.imageUrl}
              alt={product.name}
              priority
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Product Details */}
        <div className="flex flex-col lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2.5">
            {product.categoryId && product.categoryName && (
              <Link
                href={buildCatalogHref({ categoryId: product.categoryId })}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
              >
                {product.categoryName}
              </Link>
            )}
            <StockBadge stockQuantity={product.stockQuantity} showCount />
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {product.name}
          </h1>

          <p className="mt-4 text-3xl font-bold text-slate-950">
            {formatINR(product.price)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Inclusive of all taxes • Sold by MaitraStore
          </p>

          <div className="mt-6">
            <h2 className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              Description
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description}
            </p>
          </div>

          <ProductPurchasePanel product={product} />

          <div className="mt-auto pt-8">
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-950"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to catalog
            </Link>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="mt-14">
          <h2 className="text-xl font-bold tracking-tight text-slate-950">
            More in {product.categoryName}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
