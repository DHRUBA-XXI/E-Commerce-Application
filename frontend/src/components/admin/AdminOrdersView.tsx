"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useAuth";
import { useAdminOrders, useUpdateOrderStatus } from "@/hooks/useOrders";
import { ApiError } from "@/lib/api/error";
import { formatINR, formatOrderDate } from "@/lib/format";
import {
  ALL_ORDER_STATUSES,
  getAllowedNextStatuses,
} from "@/lib/orders/status";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import type { OrderResponseDTO, OrderStatus } from "@/types/order";

export function AdminOrdersView() {
  const { data: liveUser } = useCurrentUser();

  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [pageNo, setPageNo] = useState(0);
  const [draftStatuses, setDraftStatuses] = useState<
    Record<number, OrderStatus>
  >({});
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const ordersQuery = useAdminOrders(
    {
      status: statusFilter,
      pageNo,
      pageSize: 10,
    },
    liveUser !== null
  );
  const updateStatus = useUpdateOrderStatus();

  async function handleStatusUpdate(order: OrderResponseDTO) {
    const allowed = getAllowedNextStatuses(order.status);
    const nextStatus = draftStatuses[order.orderId] ?? allowed[0];
    if (!nextStatus) return;

    if (nextStatus === "CANCELLED") {
      const ok = window.confirm(
        `Cancel Order #${order.orderId}? Reserved stock will be restored immediately.`
      );
      if (!ok) return;
    }

    setBanner(null);
    setUpdatingOrderId(order.orderId);
    try {
      const updated = await updateStatus.mutateAsync({
        orderId: order.orderId,
        status: nextStatus,
      });
      setDraftStatuses((prev) => {
        const copy = { ...prev };
        delete copy[order.orderId];
        return copy;
      });
      setBanner({
        type: "success",
        text: `Order #${updated.orderId} moved to ${updated.status}.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Could not update order status.",
      });
      if (err instanceof ApiError && err.isConflict) {
        void ordersQuery.refetch();
      }
    } finally {
      setUpdatingOrderId(null);
    }
  }

  const paged = ordersQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Orders Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track customer orders, advance valid fulfillment states, and monitor
            flagged refunds.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void ordersQuery.refetch()}
          disabled={ordersQuery.isFetching}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Status Filter Pills */}
      <div
        role="group"
        aria-label="Filter orders by status"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => {
            setStatusFilter("");
            setPageNo(0);
          }}
          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            statusFilter === ""
              ? "bg-slate-900 text-white"
              : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
          }`}
        >
          All Statuses
        </button>
        {ALL_ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => {
              setStatusFilter(status);
              setPageNo(0);
            }}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === status
                ? "bg-slate-900 text-white"
                : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm font-medium ${
            banner.type === "error"
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          {banner.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {ordersQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading orders...
          </div>
        ) : ordersQuery.error ? (
          <div className="p-6 text-sm font-medium text-red-800">
            {ordersQuery.error instanceof Error
              ? ordersQuery.error.message
              : "Unable to load orders."}
          </div>
        ) : !paged || paged.content.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-slate-600">
            No orders found{statusFilter ? ` with status ${statusFilter}` : ""}.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold tracking-wide text-slate-700 uppercase">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Update Status</th>
                    <th className="px-4 py-3 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paged.content.map((order) => {
                    const allowedNext = getAllowedNextStatuses(order.status);
                    const selectedNext =
                      draftStatuses[order.orderId] ?? allowedNext[0] ?? "";
                    const isUpdating = updatingOrderId === order.orderId;

                    return (
                      <tr
                        key={order.orderId}
                        className={
                          order.refundRequired ? "bg-red-50/40" : "bg-white"
                        }
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-bold text-slate-950">
                            #{order.orderId}
                          </p>
                          <p className="text-xs text-slate-600">
                            {formatOrderDate(order.orderDate)}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-950">
                            {order.customerEmail ?? "—"}
                          </p>
                          <p className="max-w-xs truncate text-xs text-slate-600">
                            {order.items.length} line item(s)
                            {order.razorpayPaymentId
                              ? ` • ${order.razorpayPaymentId}`
                              : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 font-bold whitespace-nowrap text-slate-950">
                          {formatINR(order.totalAmount)}
                        </td>

                        <td className="px-4 py-3.5">
                          <OrderStatusBadge
                            status={order.status}
                            refundRequired={order.refundRequired}
                          />
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {allowedNext.length === 0 ? (
                            <span className="text-xs font-medium text-slate-500">
                              Terminal state
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <label
                                htmlFor={`status-select-${order.orderId}`}
                                className="sr-only"
                              >
                                Next status for order {order.orderId}
                              </label>
                              <select
                                id={`status-select-${order.orderId}`}
                                value={selectedNext}
                                disabled={isUpdating}
                                onChange={(e) =>
                                  setDraftStatuses((prev) => ({
                                    ...prev,
                                    [order.orderId]: e.target
                                      .value as OrderStatus,
                                  }))
                                }
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-950 focus:border-slate-900 focus:outline-none"
                              >
                                {allowedNext.map((next) => (
                                  <option key={next} value={next}>
                                    → {next}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleStatusUpdate(order)}
                                disabled={isUpdating}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                              >
                                {isUpdating && (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                )}
                                Update
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <Link
                            href={`/orders/${order.orderId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
                          >
                            View
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {paged.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
                <p className="text-slate-700">
                  Page{" "}
                  <span className="font-semibold text-slate-950">
                    {paged.pageNumber + 1}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-slate-950">
                    {paged.totalPages}
                  </span>{" "}
                  ({paged.totalElements} orders)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={paged.pageNumber <= 0}
                    onClick={() => setPageNo((p) => Math.max(0, p - 1))}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={paged.last}
                    onClick={() => setPageNo((p) => p + 1)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
