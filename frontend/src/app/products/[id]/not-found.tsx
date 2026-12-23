import Link from "next/link";
import { PackageX } from "lucide-react";

export default function ProductNotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <PackageX className="h-14 w-14 text-slate-400" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold text-slate-950">
        Product not found
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        This product may have been archived or the link is no longer valid.
      </p>
      <Link
        href="/products"
        className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Browse all products
      </Link>
    </section>
  );
}
