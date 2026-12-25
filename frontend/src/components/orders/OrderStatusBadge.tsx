import { AlertTriangle } from "lucide-react";
import { ORDER_STATUS_META } from "@/lib/orders/status";
import type { OrderStatus } from "@/types/order";

interface OrderStatusBadgeProps {
  status: OrderStatus;
  refundRequired?: boolean;
}

export function OrderStatusBadge({
  status,
  refundRequired = false,
}: OrderStatusBadgeProps) {
  const meta = ORDER_STATUS_META[status] ?? {
    label: status,
    badgeClass: "border-slate-300 bg-slate-100 text-slate-800",
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
      {refundRequired && (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-900">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Refund Required
        </span>
      )}
    </div>
  );
}
