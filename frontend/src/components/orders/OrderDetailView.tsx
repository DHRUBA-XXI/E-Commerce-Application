"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CreditCard,
  Loader2,
  MapPin,
  Receipt,
  XCircle,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useAuth";
import { useCancelPendingOrder, useOrderDetail } from "@/hooks/useOrders";
import { ApiError } from "@/lib/api/error";
import { formatINR, formatOrderDate } from "@/lib/format";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { ProductImage } from "@/components/storefront/ProductImage";

interface OrderDetailViewProps {
  orderId: number;
}

export function OrderDetailView({ orderId }: OrderDetailViewProps) {
  const { data: liveUser } = useCurrentUser();
  const orderQuery = useOrderDetail(orderId, liveUser !== null);
  const cancelMutation = useCancelPendingOrder();
  const [cancelError, setCancelError] = useState<string | null>(null);

  async function handleCancel() {
    setCancelError(null);
    try {
      await cancelMutation.mutateAsync(orderId);
    } catch (err) {
      setCancelError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not cancel pending order."
      );
    }
  }

  if (orderQuery.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
          Loading order #{orderId}...
        </div>
      </div>
    );
  }

  if (orderQuery.error) {
    const isForbiddenOrNotFound =
      orderQuery.error instanceof ApiError &&
      (orderQuery.error.isForbidden || orderQuery.error.isNotFound);

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
        <h2 className="mt-3 text-lg font-bold text-slate-950">
          {isForbiddenOrNotFound
            ? "Order not available"
            : "Failed to load order"}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {orderQuery.error instanceof Error
            ? orderQuery.error.message
            : "Please try again later."}
        </p>
        <Link
          href="/orders"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Link>
      </div>
    );
  }

  const order = orderQuery.data;
  if (!order) return null;

  const isOwner =
    liveUser &&
    order.customerEmail &&
    liveUser.email.toLowerCase() === order.customerEmail.toLowerCase();
  const canCustomerCancel = order.status === "PENDING" && isOwner;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={
            liveUser?.role === "ADMINISTRATOR" && !isOwner
              ? "/admin/orders"
              : "/orders"
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>

        {canCustomerCancel && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/checkout?resume=1"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Resume Payment
            </Link>
            <button
              type="button"
              onClick={handleCancel}
              disabled={cancelMutation.isPending}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
            >
              {cancelMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" aria-hidden="true" />
              )}
              {cancelMutation.isPending ? "Cancelling..." : "Cancel Order"}
            </button>
          </div>
        )}
      </div>

      {cancelError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{cancelError}</span>
        </div>
      )}

      {order.refundRequired && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-5 text-sm text-red-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
          <div>
            <p className="font-bold">Refund Pending / Manual Review Flagged</p>
            <p className="mt-1">
              A payment was recorded for this order after expiration or with an
              amount discrepancy. Keep payment reference{" "}
              <span className="font-mono font-semibold">
                {order.razorpayPaymentId ?? "—"}
              </span>{" "}
              for support tracking.
            </p>
          </div>
        </div>
      )}

      {/* Header Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-950">
                Order #{order.orderId}
              </h1>
              <OrderStatusBadge
                status={order.status}
                refundRequired={order.refundRequired}
              />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Placed on {formatOrderDate(order.orderDate)}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold text-slate-600 uppercase">
              Order Total
            </p>
            <p className="text-2xl font-bold text-slate-950">
              {formatINR(order.totalAmount)}
            </p>
          </div>
        </div>

        {/* Shipping + Payment Metadata */}
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Shipping &amp; Customer
            </h2>
            {order.customerEmail && (
              <p className="mt-2 font-semibold text-slate-950">
                {order.customerEmail}
              </p>
            )}
            <p className="mt-1 whitespace-pre-line text-slate-700">
              {order.shippingAddress}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
              Payment References
            </h2>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-600">Razorpay Order ID</dt>
                <dd className="font-mono font-semibold text-slate-950">
                  {order.razorpayOrderId ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-600">Razorpay Payment ID</dt>
                <dd className="font-mono font-semibold text-slate-950">
                  {order.razorpayPaymentId ?? "Not paid yet"}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Snapshotted Order Items */}
        <div className="mt-6">
          <h2 className="text-sm font-bold text-slate-950">
            Items ({order.items.length})
          </h2>
          <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {order.items.map((item, idx) => (
              <li
                key={`${item.productId ?? idx}`}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.productName}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  {item.productId ? (
                    <Link
                      href={`/products/${item.productId}`}
                      className="text-sm font-bold text-slate-950 hover:text-indigo-700 hover:underline"
                    >
                      {item.productName}
                    </Link>
                  ) : (
                    <p className="text-sm font-bold text-slate-950">
                      {item.productName}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-slate-600">
                    Qty {item.quantity} × {formatINR(item.priceAtPurchase)}{" "}
                    <span className="text-slate-500">(price at purchase)</span>
                  </p>
                </div>
                <p className="text-sm font-bold text-slate-950">
                  {formatINR(item.subTotal)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
