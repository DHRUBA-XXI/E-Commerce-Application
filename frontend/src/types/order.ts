export type OrderStatus =
  | "PENDING"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export interface CheckoutResponseDTO {
  orderId: number;
  razorpayOrderId: string;
  razorpayKeyId: string;
  amountInPaise: number;
  currency: string;
  totalAmount: number;
  status: OrderStatus;
  orderDate: string;
  expiresAt: string;
}

export interface OrderItemResponseDTO {
  productId: number | null;
  productName: string;
  imageUrl: string | null;
  quantity: number;
  priceAtPurchase: number;
  subTotal: number;
}

export interface OrderResponseDTO {
  orderId: number;
  orderDate: string;
  totalAmount: number;
  status: OrderStatus;
  customerEmail: string | null;
  shippingAddress: string;
  items: OrderItemResponseDTO[];
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  refundRequired: boolean;
}

export interface PaymentVerificationDTO {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface OrderStatusUpdateRequestDTO {
  status: OrderStatus;
}
