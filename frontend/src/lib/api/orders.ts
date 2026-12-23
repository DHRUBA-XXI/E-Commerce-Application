import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import type { PagedResponseDTO } from "@/types/api";
import type {
  CheckoutResponseDTO,
  OrderResponseDTO,
  OrderStatus,
  PaymentVerificationDTO,
} from "@/types/order";

export const ordersApi = {
  checkout: () => apiClient.post<CheckoutResponseDTO>("/orders/checkout"),

  /**
   * Returns null when backend responds with 404 (no unpaid pending order).
   * Preserves 409 (e.g., order still initializing payment) so the UI can inform the user.
   */
  getPendingOrder: async (): Promise<CheckoutResponseDTO | null> => {
    try {
      return await apiClient.get<CheckoutResponseDTO>("/orders/pending");
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) {
        return null;
      }
      throw err;
    }
  },

  verifyPayment: (payload: PaymentVerificationDTO) =>
    apiClient.post<OrderResponseDTO>("/orders/verify-payment", payload),

  cancelPendingOrder: (orderId: number) =>
    apiClient.post<OrderResponseDTO>(`/orders/${orderId}/cancel`),

  getOrderHistory: () =>
    apiClient.get<OrderResponseDTO[]>("/orders/orderHistory"),

  getOrderById: (orderId: number) =>
    apiClient.get<OrderResponseDTO>(`/orders/${orderId}`),

  getAdminOrders: (params: {
    status?: OrderStatus | "";
    pageNo?: number;
    pageSize?: number;
  }) =>
    apiClient.get<PagedResponseDTO<OrderResponseDTO>>("/orders/admin", {
      query: {
        status: params.status || undefined,
        pageNo: params.pageNo,
        pageSize: params.pageSize,
      },
    }),

  updateOrderStatus: (orderId: number, status: OrderStatus) =>
    apiClient.put<OrderResponseDTO>(`/orders/${orderId}/status`, { status }),
};
