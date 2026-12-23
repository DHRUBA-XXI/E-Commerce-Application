import { cartApi } from "@/lib/api/cart";
import { inventoryApi } from "@/lib/api/inventory";
import type {
  CartItemDTO,
  CartResponseDTO,
  GuestCartEntry,
} from "@/types/cart";

const GUEST_CART_STORAGE_KEY = "maitra_guest_cart_v1";
const SYNC_NOTICE_STORAGE_KEY = "maitra_cart_sync_notice_v1";
export const GUEST_CART_EVENT = "maitra:guest-cart-changed";

let inFlightSync: Promise<string | null> | null = null;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function notifyGuestCartChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GUEST_CART_EVENT));
  }
}

export function readGuestCartEntries(): GuestCartEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const merged = new Map<number, number>();
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === "object" &&
        Number.isInteger((entry as GuestCartEntry).productId) &&
        (entry as GuestCartEntry).productId > 0 &&
        Number.isInteger((entry as GuestCartEntry).quantity) &&
        (entry as GuestCartEntry).quantity > 0
      ) {
        const { productId, quantity } = entry as GuestCartEntry;
        merged.set(productId, (merged.get(productId) ?? 0) + quantity);
      }
    }

    return Array.from(merged.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));
  } catch {
    return [];
  }
}

export function writeGuestCartEntries(entries: GuestCartEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    const valid = entries.filter(
      (e) =>
        Number.isInteger(e.productId) &&
        e.productId > 0 &&
        Number.isInteger(e.quantity) &&
        e.quantity > 0
    );
    if (valid.length === 0) {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(valid));
    }
    notifyGuestCartChanged();
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearGuestCartEntries(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    notifyGuestCartChanged();
  } catch {
    // Ignore
  }
}

export function consumeCartSyncNotice(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const notice = window.sessionStorage.getItem(SYNC_NOTICE_STORAGE_KEY);
    if (notice) {
      window.sessionStorage.removeItem(SYNC_NOTICE_STORAGE_KEY);
    }
    return notice;
  } catch {
    return null;
  }
}

function saveCartSyncNotice(notice: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SYNC_NOTICE_STORAGE_KEY, notice);
  } catch {
    // Ignore
  }
}

export function addGuestCartEntry(
  productId: number,
  quantity: number,
  availableStock: number
): void {
  if (quantity <= 0) {
    throw new Error("Quantity must be at least 1.");
  }
  const entries = readGuestCartEntries();
  const existing = entries.find((e) => e.productId === productId);
  const nextQuantity = (existing?.quantity ?? 0) + quantity;

  if (nextQuantity > availableStock) {
    throw new Error(
      `Only ${availableStock} unit(s) available in stock for this product.`
    );
  }

  const updated = existing
    ? entries.map((e) =>
        e.productId === productId ? { ...e, quantity: nextQuantity } : e
      )
    : [...entries, { productId, quantity: nextQuantity }];

  writeGuestCartEntries(updated);
}

export function updateGuestCartEntry(
  productId: number,
  quantity: number,
  availableStock?: number
): void {
  if (quantity <= 0) {
    removeGuestCartEntry(productId);
    return;
  }

  if (availableStock !== undefined && quantity > availableStock) {
    throw new Error(`Only ${availableStock} unit(s) available in stock.`);
  }

  const entries = readGuestCartEntries();
  const updated = entries.map((e) =>
    e.productId === productId ? { ...e, quantity } : e
  );
  writeGuestCartEntries(updated);
}

export function removeGuestCartEntry(productId: number): void {
  const entries = readGuestCartEntries().filter(
    (e) => e.productId !== productId
  );
  writeGuestCartEntries(entries);
}

/**
 * Hydrates localStorage guest entries against live public inventory so prices
 * and stock caps are never stale, pruning archived/404 products automatically.
 */
export async function resolveGuestCart(): Promise<CartResponseDTO> {
  const entries = readGuestCartEntries();
  if (entries.length === 0) {
    return { items: [], cartTotal: 0 };
  }

  const results = await Promise.allSettled(
    entries.map((entry) => inventoryApi.getProductById(entry.productId))
  );

  const items: CartItemDTO[] = [];
  const validEntries: GuestCartEntry[] = [];
  let cartTotal = 0;
  let pruned = false;

  results.forEach((res, idx) => {
    const entry = entries[idx];
    if (res.status !== "fulfilled" || !res.value || !res.value.active) {
      pruned = true;
      return;
    }

    const product = res.value;
    const subTotal = roundCurrency(product.price * entry.quantity);
    cartTotal = roundCurrency(cartTotal + subTotal);

    validEntries.push(entry);
    items.push({
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      price: product.price,
      quantity: entry.quantity,
      availableStock: product.stockQuantity,
      subTotal,
    });
  });

  if (pruned) {
    writeGuestCartEntries(validEntries);
  }

  return { items, cartTotal };
}

/**
 * Merges guest localStorage cart items into the authenticated user's Redis cart.
 * Uses a single-flight lock so concurrent mounts/login callbacks never double-add.
 */
export function syncGuestCartToServer(): Promise<string | null> {
  const entries = readGuestCartEntries();
  if (entries.length === 0) {
    return Promise.resolve(null);
  }

  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    try {
      const existingServerCart = await cartApi.getCart();
      const existingMap = new Map<number, number>(
        existingServerCart.items.map((item) => [item.productId, item.quantity])
      );

      let adjustedCount = 0;
      let skippedCount = 0;

      for (const entry of entries) {
        try {
          const product = await inventoryApi.getProductById(entry.productId);
          if (!product.active || product.stockQuantity <= 0) {
            skippedCount += 1;
            continue;
          }

          const existingQty = existingMap.get(entry.productId) ?? 0;
          const remainingRoom = Math.max(0, product.stockQuantity - existingQty);
          const toAdd = Math.min(entry.quantity, remainingRoom);

          if (toAdd <= 0) {
            adjustedCount += 1;
            continue;
          }

          if (toAdd < entry.quantity) {
            adjustedCount += 1;
          }

          await cartApi.addItem(entry.productId, toAdd);
          existingMap.set(entry.productId, existingQty + toAdd);
        } catch {
          skippedCount += 1;
        }
      }

      clearGuestCartEntries();

      const notes: string[] = [];
      if (adjustedCount > 0) {
        notes.push(
          `${adjustedCount} item(s) were capped to current available stock`
        );
      }
      if (skippedCount > 0) {
        notes.push(
          `${skippedCount} unavailable item(s) could not be moved to your cart`
        );
      }

      if (notes.length > 0) {
        const message = `Your guest cart was synced (${notes.join("; ")}).`;
        saveCartSyncNotice(message);
        return message;
      }

      return null;
    } catch {
      return null;
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}
