"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  CreditCard,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useCancelPendingOrder } from "@/hooks/useOrders";
import { ApiError } from "@/lib/api/error";
import { formatINR } from "@/lib/format";
import type { CheckoutResponseDTO } from "@/types/order";

interface PendingOrderBannerProps {
  pendingOrder: CheckoutResponseDTO;
  onResumePayment?: (order: CheckoutResponseDTO) => void;
  onRefreshStatus?: () => void;
  isPaymentBusy?: boolean;
}

function getRemainingSeconds(expiresAt: string): number {
  const target = new Date(expiresAt).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.floor((target - Date.now()) / 1000));
}

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function PendingOrderBanner({
  pendingOrder,
  onResumePayment,
  onRefreshStatus,
  isPaymentBusy = false,
}: PendingOrderBannerProps) {
  const cancelMutation = useCancelPendingOrder();
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    getRemainingSeconds(pendingOrder.expiresAt)
  );
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setRemainingSeconds(getRemainingSeconds(pendingOrder.expiresAt));
    const timer = setInterval(() => {
      setRemainingSeconds(getRemainingSeconds(pendingOrder.expiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [pendingOrder.expiresAt]);

  const isExpired = remainingSeconds <= 0;

  async function handleCancel() {
    setActionError(null);
    try {
      await cancelMutation.mutateAsync(pendingOrder.orderId);
    } catch (err) {
      if (err instanceof ApiError || err instanceof Error) {
        setActionError(err.message);
      } else {
        setActionError("Could not cancel pending order. Please try again.");
      }
    }
  }

  return (
    <div
      role="region"
      aria-label="Unpaid pending order"
      className="mb-6 rounded-xl border-2 border-amber-400 bg-amber-50 p-5 text-amber-950 shadow-xs"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <h2 className="text-base font-bold text-amber-950">
              Unpaid Pending Order #{pendingOrder.orderId} (
              {formatINR(pendingOrder.totalAmount)})
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                isExpired
                  ? "bg-red-100 text-red-900"
                  : "bg-amber-200 text-amber-950"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {isExpired
                ? "Reservation expired"
                : `${formatCountdown(remainingSeconds)} left`}
            </span>
          </div>

          <p className="text-sm text-amber-900">
            {isExpired
              ? "The 10-minute stock reservation window has elapsed. Click Cancel now to release stock immediately, or Refresh Status once the automatic sweep finishes."
              : "Stock is currently reserved for this order. Complete payment before the timer runs out, or cancel it to start a fresh checkout."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isExpired &&
            (onResumePayment ? (
              <button
                type="button"
                onClick={() => onResumePayment(pendingOrder)}
                disabled={isPaymentBusy || cancelMutation.isPending}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPaymentBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                Resume Payment
              </button>
            ) : (
              <Link
                href="/checkout?resume=1"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                Resume Payment
              </Link>
            ))}

          {isExpired && onRefreshStatus && (
            <button
              type="button"
              onClick={onRefreshStatus}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh Status
            </button>
          )}

          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelMutation.isPending || isPaymentBusy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4" aria-hidden="true" />
            )}
            {cancelMutation.isPending ? "Cancelling..." : "Cancel Pending Order"}
          </button>
        </div>
      </div>

      {actionError && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
        >
          {actionError}
        </p>
      )}
    </div>
  );
}
