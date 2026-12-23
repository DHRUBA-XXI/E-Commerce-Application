export interface CartItemDTO {
  productId: number;
  productName: string;
  imageUrl: string | null;
  price: number;
  quantity: number;
  availableStock: number;
  subTotal: number;
}

export interface CartResponseDTO {
  items: CartItemDTO[];
  cartTotal: number;
}

export interface GuestCartEntry {
  productId: number;
  quantity: number;
}
