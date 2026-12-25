import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/auth/server";
import { OrderDetailView } from "@/components/orders/OrderDetailView";

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { id } = await params;
  const orderId = Number(id);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    notFound();
  }

  await requireCurrentUser(`/orders/${orderId}`);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <OrderDetailView orderId={orderId} />
    </section>
  );
}
