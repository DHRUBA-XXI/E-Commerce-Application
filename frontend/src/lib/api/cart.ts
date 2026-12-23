import { apiClient } from "@/lib/api/client";
import type { CartResponseDTO } from "@/types/cart";

export const cartApi = {
  getCart: () => apiClient.get<CartResponseDTO>("/cart"),

  addItem: (productId: number, quantity: number) =>
    apiClient.post<CartResponseDTO>("/cart/addItem", undefined, {
      query: { productId, quantity },
    }),

  updateItemQuantity: (productId: number, quantity: number) =>
    apiClient.patch<CartResponseDTO>(`/cart/items/${productId}`, undefined, {
      query: { quantity },
    }),

  removeItem: (productId: number) =>
    apiClient.delete<CartResponseDTO>(`/cart/items/${productId}`),

  clearCart: () => apiClient.delete<CartResponseDTO>("/cart"),
};
