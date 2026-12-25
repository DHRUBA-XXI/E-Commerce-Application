import { requireCurrentUser } from "@/lib/auth/server";
import { OrderHistoryView } from "@/components/orders/OrderHistoryView";

export default async function OrdersPage() {
  await requireCurrentUser("/orders");

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          My Orders
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Track recent purchases, view payment references, or resume pending
          checkouts.
        </p>
      </div>
      <OrderHistoryView />
    </section>
  );
}
