import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatINR } from "@/lib/format";
import { ProductImage } from "@/components/storefront/ProductImage";
import { StockBadge } from "@/components/storefront/StockBadge";
import type { ProductResponseDTO } from "@/types/inventory";

interface ProductCardProps {
  product: ProductResponseDTO;
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md">
      <Link
        href={`/products/${product.id}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 focus:outline-none"
      >
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          {product.categoryName ? (
            <span className="truncate text-xs font-semibold tracking-wide text-indigo-700 uppercase">
              {product.categoryName}
            </span>
          ) : (
            <span />
          )}
          <StockBadge stockQuantity={product.stockQuantity} />
        </div>

        <h3 className="mt-2 line-clamp-2 text-base font-bold text-slate-950">
          <Link
            href={`/products/${product.id}`}
            className="hover:text-indigo-700 hover:underline focus:outline-none"
          >
            {product.name}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {product.description}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-lg font-bold text-slate-950">
            {formatINR(product.price)}
          </span>
          <Link
            href={`/products/${product.id}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:text-indigo-700"
          >
            Details
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
