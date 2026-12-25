"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ordersApi } from "@/lib/api/orders";
import { queryKeys } from "@/lib/query/keys";
import type { PagedResponseDTO } from "@/types/api";
import type {
  CheckoutResponseDTO,
  OrderResponseDTO,
  OrderStatus,
  PaymentVerificationDTO,
} from "@/types/order";

export function usePendingOrder(enabled = true) {
  return useQuery<CheckoutResponseDTO | null>({
    queryKey: queryKeys.orders.pending,
    queryFn: ordersApi.getPendingOrder,
    enabled,
    staleTime: 10_000,
  });
}

export function useOrderHistory(enabled = true) {
  return useQuery<OrderResponseDTO[]>({
    queryKey: queryKeys.orders.history,
    queryFn: ordersApi.getOrderHistory,
    enabled,
    staleTime: 15_000,
  });
}

export function useOrderDetail(orderId: number, enabled = true) {
  return useQuery<OrderResponseDTO>({
    queryKey: queryKeys.orders.detail(orderId),
    queryFn: () => ordersApi.getOrderById(orderId),
    enabled: enabled && Number.isInteger(orderId) && orderId > 0,
    staleTime: 15_000,
  });
}

export function useAdminOrders(
  params: { status?: OrderStatus | ""; pageNo: number; pageSize: number },
  enabled = true
) {
  return useQuery<PagedResponseDTO<OrderResponseDTO>>({
    queryKey: queryKeys.orders.adminList({
      status: params.status || undefined,
      pageNo: params.pageNo,
      pageSize: params.pageSize,
    }),
    queryFn: () => ordersApi.getAdminOrders(params),
    enabled,
    staleTime: 10_000,
  });
}

export function useStartCheckout() {
  const queryClient = useQueryClient();

  return useMutation<CheckoutResponseDTO, Error, void>({
    mutationFn: ordersApi.checkout,
    onSuccess: (checkoutOrder) => {
      queryClient.setQueryData(queryKeys.orders.pending, checkoutOrder);
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.history });
    },
  });
}

export function useVerifyPayment() {
  const queryClient = useQueryClient();

  return useMutation<OrderResponseDTO, Error, PaymentVerificationDTO>({
    mutationFn: ordersApi.verifyPayment,
    onSuccess: (confirmedOrder) => {
      queryClient.setQueryData(queryKeys.orders.pending, null);
      queryClient.setQueryData(
        queryKeys.orders.detail(confirmedOrder.orderId),
        confirmedOrder
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.history });
    },
  });
}

export function useCancelPendingOrder() {
  const queryClient = useQueryClient();

  return useMutation<OrderResponseDTO, Error, number>({
    mutationFn: ordersApi.cancelPendingOrder,
    onSuccess: (cancelledOrder) => {
      queryClient.setQueryData(queryKeys.orders.pending, null);
      queryClient.setQueryData(
        queryKeys.orders.detail(cancelledOrder.orderId),
        cancelledOrder
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.history });
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.root });
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    OrderResponseDTO,
    Error,
    { orderId: number; status: OrderStatus }
  >({
    mutationFn: ({ orderId, status }) =>
      ordersApi.updateOrderStatus(orderId, status),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(
        queryKeys.orders.detail(updatedOrder.orderId),
        updatedOrder
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.orders.root });
    },
  });
}
