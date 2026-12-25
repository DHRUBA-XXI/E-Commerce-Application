import type { OrderStatus } from "@/types/order";

export const ALL_ORDER_STATUSES: readonly OrderStatus[] = [
  "PENDING",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: "Pending Payment",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-950",
  },
  PROCESSING: {
    label: "Processing",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-900",
  },
  SHIPPED: {
    label: "Shipped",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-900",
  },
  DELIVERED: {
    label: "Delivered",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-800",
  },
};

export function getAllowedNextStatuses(status: OrderStatus): OrderStatus[] {
  return ALLOWED_ORDER_TRANSITIONS[status] ?? [];
}
