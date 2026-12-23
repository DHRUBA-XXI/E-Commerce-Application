"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/hooks/useAuth";
import { cartApi } from "@/lib/api/cart";
import {
  addGuestCartEntry,
  clearGuestCartEntries,
  GUEST_CART_EVENT,
  removeGuestCartEntry,
  resolveGuestCart,
  updateGuestCartEntry,
} from "@/lib/cart/guestCart";
import { queryKeys } from "@/lib/query/keys";
import type { CartResponseDTO } from "@/types/cart";

const EMPTY_CART: CartResponseDTO = { items: [], cartTotal: 0 };

export function useCart() {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const isAuthenticated = Boolean(user);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const cartQueryKey = [
    ...queryKeys.cart.root,
    isAuthenticated ? `user:${user!.id}` : "guest",
  ] as const;

  const cartQuery = useQuery<CartResponseDTO>({
    queryKey: cartQueryKey,
    queryFn: () =>
      isAuthenticated ? cartApi.getCart() : resolveGuestCart(),
    enabled: isAuthenticated || hydrated,
    staleTime: 15_000,
  });

  // Keep guest cart synced across tabs or direct mutations
  useEffect(() => {
    if (isAuthenticated || typeof window === "undefined") return;

    const handleGuestChange = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
    };

    window.addEventListener(GUEST_CART_EVENT, handleGuestChange);
    window.addEventListener("storage", handleGuestChange);
    return () => {
      window.removeEventListener(GUEST_CART_EVENT, handleGuestChange);
      window.removeEventListener("storage", handleGuestChange);
    };
  }, [isAuthenticated, queryClient]);

  const addItemMutation = useMutation<
    CartResponseDTO,
    Error,
    { productId: number; quantity: number; availableStock: number }
  >({
    mutationFn: async ({ productId, quantity, availableStock }) => {
      if (isAuthenticated) {
        return cartApi.addItem(productId, quantity);
      }
      addGuestCartEntry(productId, quantity, availableStock);
      return resolveGuestCart();
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(cartQueryKey, updated);
    },
  });

  const updateQuantityMutation = useMutation<
    CartResponseDTO,
    Error,
    { productId: number; quantity: number; availableStock?: number }
  >({
    mutationFn: async ({ productId, quantity, availableStock }) => {
      if (isAuthenticated) {
        return cartApi.updateItemQuantity(productId, quantity);
      }
      updateGuestCartEntry(productId, quantity, availableStock);
      return resolveGuestCart();
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(cartQueryKey, updated);
    },
  });

  const removeItemMutation = useMutation<CartResponseDTO, Error, number>({
    mutationFn: async (productId) => {
      if (isAuthenticated) {
        return cartApi.removeItem(productId);
      }
      removeGuestCartEntry(productId);
      return resolveGuestCart();
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(cartQueryKey, updated);
    },
  });

  const clearCartMutation = useMutation<CartResponseDTO, Error, void>({
    mutationFn: async () => {
      if (isAuthenticated) {
        return cartApi.clearCart();
      }
      clearGuestCartEntries();
      return EMPTY_CART;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(cartQueryKey, updated);
    },
  });

  const cart = cartQuery.data ?? EMPTY_CART;
  const totalItemCount = cart.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const hasStockIssues = cart.items.some(
    (item) => item.availableStock <= 0 || item.quantity > item.availableStock
  );

  return {
    cart,
    totalItemCount,
    hasStockIssues,
    isGuest: !isAuthenticated,
    isLoading: !hydrated || cartQuery.isLoading,
    isFetching: cartQuery.isFetching,
    error: cartQuery.error,
    refetch: cartQuery.refetch,
    addItem: addItemMutation,
    updateQuantity: updateQuantityMutation,
    removeItem: removeItemMutation,
    clearCart: clearCartMutation,
  };
}
