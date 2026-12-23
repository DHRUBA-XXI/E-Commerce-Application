import { CartView } from "@/components/cart/CartView";

export default function CartPage() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          Shopping Cart
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review your items and adjust quantities before checkout.
        </p>
      </div>
      <CartView />
    </section>
  );
}
