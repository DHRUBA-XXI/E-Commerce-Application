"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ordersApi } from "@/lib/api/orders";
import { queryKeys } from "@/lib/query/keys";
import type {
  CheckoutResponseDTO,
  OrderResponseDTO,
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
    },
  });
}
