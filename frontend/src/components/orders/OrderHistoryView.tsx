"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CreditCard,
  Loader2,
  Package,
  XCircle,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useAuth";
import { useCancelPendingOrder, useOrderHistory } from "@/hooks/useOrders";
import { ApiError } from "@/lib/api/error";
import { formatINR, formatOrderDate } from "@/lib/format";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";

export function OrderHistoryView() {
  const { data: liveUser } = useCurrentUser();
  const ordersQuery = useOrderHistory(liveUser !== null);
  const cancelMutation = useCancelPendingOrder();

  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleCancel(orderId: number) {
    setActionError(null);
    setCancellingId(orderId);
    try {
      await cancelMutation.mutateAsync(orderId);
    } catch (err) {
      setActionError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not cancel pending order."
      );
    } finally {
      setCancellingId(null);
    }
  }

  if (ordersQuery.isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
          Loading your orders...
        </div>
      </div>
    );
  }

  if (ordersQuery.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-5 text-sm font-medium text-red-800"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
        <span>
          {ordersQuery.error instanceof Error
            ? ordersQuery.error.message
            : "Failed to load your order history."}
        </span>
      </div>
    );
  }

  const orders = ordersQuery.data ?? [];

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
        <Package className="h-12 w-12 text-slate-400" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-bold text-slate-950">No orders yet</h2>
        <p className="mt-1.5 max-w-sm text-sm text-slate-600">
          When you place an order, you can track its status and payment details
          here.
        </p>
        <Link
          href="/products"
          className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{actionError}</span>
        </div>
      )}

      {orders.map((order) => {
        const itemCount = order.items.reduce(
          (sum, item) => sum + item.quantity,
          0
        );
        const isPending = order.status === "PENDING";
        const isCancelling = cancellingId === order.orderId;

        return (
          <article
            key={order.orderId}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold text-slate-950">
                    Order #{order.orderId}
                  </h2>
                  <OrderStatusBadge
                    status={order.status}
                    refundRequired={order.refundRequired}
                  />
                </div>
                <p className="text-xs text-slate-600">
                  Placed on {formatOrderDate(order.orderDate)} • {itemCount}{" "}
                  {itemCount === 1 ? "item" : "items"}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs font-semibold text-slate-600 uppercase">
                  Total
                </p>
                <p className="text-lg font-bold text-slate-950">
                  {formatINR(order.totalAmount)}
                </p>
              </div>
            </div>

            {order.refundRequired && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900">
                Payment was received after cancellation or requires manual
                reconciliation. Refund is flagged for{" "}
                <span className="font-mono font-semibold">
                  {order.razorpayPaymentId ?? "this payment"}
                </span>
                .
              </div>
            )}

            {/* Preview of Line Items */}
            <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
              {order.items.slice(0, 3).map((item, idx) => (
                <li
                  key={`${order.orderId}-${item.productId ?? idx}`}
                  className="flex items-center justify-between gap-4"
                >
                  <span className="truncate font-medium text-slate-900">
                    {item.productName}{" "}
                    <span className="font-normal text-slate-600">
                      × {item.quantity}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-slate-900">
                    {formatINR(item.subTotal)}
                  </span>
                </li>
              ))}
              {order.items.length > 3 && (
                <li className="text-xs font-medium text-slate-600">
                  + {order.items.length - 3} more item(s)
                </li>
              )}
            </ul>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {isPending && (
                  <>
                    <Link
                      href="/checkout?resume=1"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Resume Payment
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCancel(order.orderId)}
                      disabled={isCancelling}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
                    >
                      {isCancelling ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {isCancelling ? "Cancelling..." : "Cancel Order"}
                    </button>
                  </>
                )}
              </div>

              <Link
                href={`/orders/${order.orderId}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:text-indigo-900"
              >
                View details
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
