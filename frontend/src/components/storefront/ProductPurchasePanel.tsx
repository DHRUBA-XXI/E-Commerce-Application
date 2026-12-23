"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
} from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { ApiError } from "@/lib/api/error";
import type { ProductResponseDTO } from "@/types/inventory";

interface ProductPurchasePanelProps {
  product: ProductResponseDTO;
}

export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  const { cart, addItem } = useCart();

  const existingInCart =
    cart.items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const maxStock = Math.max(0, product.stockQuantity);
  const remainingAddable = Math.max(0, maxStock - existingInCart);
  const outOfStock = maxStock === 0;
  const atCartLimit = !outOfStock && remainingAddable === 0;

  const [quantity, setQuantity] = useState(1);
  const [addedMessage, setAddedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const effectiveQuantity =
    remainingAddable > 0 ? Math.min(quantity, remainingAddable) : 1;

  function decrement() {
    setQuantity((q) => Math.max(1, q - 1));
    setAddedMessage(null);
    setErrorMessage(null);
  }

  function increment() {
    setQuantity((q) => Math.min(Math.max(1, remainingAddable), q + 1));
    setAddedMessage(null);
    setErrorMessage(null);
  }

  async function handleAddToCart() {
    setAddedMessage(null);
    setErrorMessage(null);

    try {
      await addItem.mutateAsync({
        productId: product.id,
        quantity: effectiveQuantity,
        availableStock: maxStock,
      });
      setAddedMessage(
        `Added ${effectiveQuantity} × ${product.name} to your cart.`
      );
      setQuantity(1);
    } catch (err) {
      if (err instanceof ApiError || err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Could not add item to cart. Please try again.");
      }
    }
  }

  return (
    <div className="mt-6 space-y-4 border-t border-slate-200 pt-6">
      {outOfStock ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          This item is currently out of stock. Check back soon for restocks.
        </div>
      ) : atCartLimit ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-medium">
            You already have all {maxStock} available unit(s) in your cart.
          </span>
          <Link
            href="/cart"
            className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            View Cart
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label
              htmlFor="product-quantity"
              className="block text-xs font-semibold text-slate-800"
            >
              Quantity
              {existingInCart > 0 && (
                <span className="ml-1.5 font-normal text-slate-600">
                  ({existingInCart} in cart)
                </span>
              )}
            </label>
            <div className="mt-1 inline-flex items-center rounded-lg border border-slate-300 bg-white">
              <button
                type="button"
                onClick={decrement}
                disabled={effectiveQuantity <= 1 || addItem.isPending}
                aria-label="Decrease quantity"
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="product-quantity"
                type="number"
                min={1}
                max={remainingAddable}
                value={effectiveQuantity}
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  if (Number.isInteger(parsed)) {
                    setQuantity(Math.min(remainingAddable, Math.max(1, parsed)));
                  }
                }}
                className="h-10 w-14 border-x border-slate-200 bg-white text-center text-sm font-semibold text-slate-950 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <button
                type="button"
                onClick={increment}
                disabled={
                  effectiveQuantity >= remainingAddable || addItem.isPending
                }
                aria-label="Increase quantity"
                className="flex h-10 w-10 cursor-pointer items-center justify-center text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 self-end">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={addItem.isPending}
              className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {addItem.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              )}
              {addItem.isPending ? "Adding..." : "Add to Cart"}
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{errorMessage}</span>
        </div>
      )}

      {addedMessage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-950"
        >
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            {addedMessage}
          </span>
          <Link
            href="/cart"
            className="text-xs font-bold text-emerald-900 underline underline-offset-4 hover:text-emerald-700"
          >
            Go to Cart →
          </Link>
        </div>
      )}
    </div>
  );
}
