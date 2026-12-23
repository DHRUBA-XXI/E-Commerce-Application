export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
  },
  cart: {
    root: ["cart"] as const,
  },
  orders: {
    root: ["orders"] as const,
    history: ["orders", "history"] as const,
    pending: ["orders", "pending"] as const,
    detail: (orderId: number) => ["orders", "detail", orderId] as const,
    adminList: (params: { status?: string; pageNo: number; pageSize: number }) =>
      ["orders", "admin", params] as const,
  },
  inventory: {
    categories: ["inventory", "categories"] as const,
    products: ["inventory", "products"] as const,
    product: (id: number) => ["inventory", "products", id] as const,
    adminProducts: ["inventory", "admin", "products"] as const,
  },
};
