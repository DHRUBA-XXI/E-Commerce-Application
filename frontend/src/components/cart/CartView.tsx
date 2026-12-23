"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Info,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { usePendingOrder } from "@/hooks/useOrders";
import { ApiError } from "@/lib/api/error";
import { consumeCartSyncNotice } from "@/lib/cart/guestCart";
import { formatINR } from "@/lib/format";
import { PendingOrderBanner } from "@/components/cart/PendingOrderBanner";
import { ProductImage } from "@/components/storefront/ProductImage";

export function CartView() {
  const { data: user } = useCurrentUser();
  const {
    cart,
    totalItemCount,
    hasStockIssues,
    isGuest,
    isLoading,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const pendingOrderQuery = usePendingOrder(Boolean(user));
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);

  useEffect(() => {
    const notice = consumeCartSyncNotice();
    if (notice) {
      setSyncNotice(notice);
    }
  }, [user]);

  async function handleQuantityChange(
    productId: number,
    nextQuantity: number,
    availableStock: number
  ) {
    setMutationError(null);
    setBusyProductId(productId);
    try {
      await updateQuantity.mutateAsync({
        productId,
        quantity: nextQuantity,
        availableStock,
      });
    } catch (err) {
      setMutationError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not update quantity."
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleRemove(productId: number) {
    setMutationError(null);
    setBusyProductId(productId);
    try {
      await removeItem.mutateAsync(productId);
    } catch (err) {
      setMutationError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not remove item."
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleClearCart() {
    setMutationError(null);
    try {
      await clearCart.mutateAsync();
    } catch (err) {
      setMutationError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not clear cart."
      );
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
          <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
          Loading your cart...
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Pending Order Recovery Banner (Signed-in users) */}
      {user && pendingOrderQuery.data && (
        <PendingOrderBanner
          pendingOrder={pendingOrderQuery.data}
          onRefreshStatus={() => void pendingOrderQuery.refetch()}
        />
      )}

      {user &&
        pendingOrderQuery.error instanceof ApiError &&
        pendingOrderQuery.error.isConflict && (
          <div
            role="status"
            className="mb-6 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{pendingOrderQuery.error.message}</span>
          </div>
        )}

      {/* Guest Sync Adjustment Notice */}
      {syncNotice && (
        <div
          role="status"
          className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-950"
        >
          <span className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
            {syncNotice}
          </span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="cursor-pointer text-xs font-semibold text-indigo-900 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Guest Info Banner */}
      {isGuest && cart.items.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-800 shadow-xs">
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-indigo-700" />
            Shopping as a guest. Your cart is saved on this device and will
            automatically merge into your account when you sign in.
          </span>
          <Link
            href="/login?next=%2Fcart"
            className="font-semibold text-indigo-700 underline underline-offset-4 hover:text-indigo-900"
          >
            Sign in now
          </Link>
        </div>
      )}

      {mutationError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{mutationError}</span>
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
          <ShoppingBag className="h-12 w-12 text-slate-400" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-bold text-slate-950">
            Your cart is empty
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-slate-600">
            Explore our catalog to add everyday essentials to your cart.
          </p>
          <Link
            href="/products"
            className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Cart Line Items */}
          <div className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">
                {totalItemCount} {totalItemCount === 1 ? "item" : "items"} in
                cart
              </p>
              <button
                type="button"
                onClick={handleClearCart}
                disabled={clearCart.isPending}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-900 hover:underline disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {clearCart.isPending ? "Clearing..." : "Clear cart"}
              </button>
            </div>

            {cart.items.map((item) => {
              const isOutOfStock = item.availableStock <= 0;
              const exceedsStock =
                !isOutOfStock && item.quantity > item.availableStock;
              const isRowBusy = busyProductId === item.productId;

              return (
                <article
                  key={item.productId}
                  className={`rounded-xl border bg-white p-4 shadow-xs sm:p-5 ${
                    isOutOfStock || exceedsStock
                      ? "border-red-300"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <Link
                      href={`/products/${item.productId}`}
                      className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                    >
                      <ProductImage
                        src={item.imageUrl}
                        alt={item.productName}
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-950">
                            <Link
                              href={`/products/${item.productId}`}
                              className="hover:text-indigo-700 hover:underline"
                            >
                              {item.productName}
                            </Link>
                          </h3>
                          <p className="mt-0.5 text-sm text-slate-600">
                            {formatINR(item.price)} each
                          </p>
                        </div>

                        <p className="text-base font-bold text-slate-950">
                          {formatINR(item.subTotal)}
                        </p>
                      </div>

                      {/* Stock Conflict Warnings */}
                      {isOutOfStock && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                          <span>
                            Currently out of stock. Remove this item to proceed
                            to checkout.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemove(item.productId)}
                            disabled={isRowBusy}
                            className="cursor-pointer font-bold text-red-900 underline"
                          >
                            Remove now
                          </button>
                        </div>
                      )}

                      {exceedsStock && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                          <span>
                            Only {item.availableStock} unit(s) available (you
                            have {item.quantity}).
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(
                                item.productId,
                                item.availableStock,
                                item.availableStock
                              )
                            }
                            disabled={isRowBusy}
                            className="cursor-pointer font-bold text-red-900 underline"
                          >
                            Set to {item.availableStock}
                          </button>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Quantity Stepper */}
                        <div className="flex items-center gap-3">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(
                                  item.productId,
                                  item.quantity - 1,
                                  item.availableStock
                                )
                              }
                              disabled={isRowBusy}
                              aria-label={`Decrease quantity of ${item.productName}`}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="flex h-8 min-w-10 items-center justify-center border-x border-slate-200 px-2 text-sm font-semibold text-slate-950">
                              {isRowBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                item.quantity
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuantityChange(
                                  item.productId,
                                  item.quantity + 1,
                                  item.availableStock
                                )
                              }
                              disabled={
                                isRowBusy ||
                                item.quantity >= item.availableStock
                              }
                              aria-label={`Increase quantity of ${item.productName}`}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="text-xs text-slate-600">
                            {item.availableStock} available
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemove(item.productId)}
                          disabled={isRowBusy}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-600 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold text-slate-950">
                Order Summary
              </h2>

              <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-700">
                  <dt>Subtotal ({totalItemCount} items)</dt>
                  <dd className="font-semibold text-slate-950">
                    {formatINR(cart.cartTotal)}
                  </dd>
                </div>
                <div className="flex justify-between text-slate-700">
                  <dt>Shipping</dt>
                  <dd className="font-semibold text-emerald-700">Free</dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-950">
                  <dt>Total</dt>
                  <dd>{formatINR(cart.cartTotal)}</dd>
                </div>
              </dl>

              {hasStockIssues && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  Resolve out-of-stock or over-limit items highlighted on the
                  left before checking out.
                </p>
              )}

              {hasStockIssues ? (
                <button
                  type="button"
                  disabled
                  className="mt-5 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-slate-300 px-4 py-3 text-sm font-semibold text-slate-600"
                >
                  Proceed to Checkout
                </button>
              ) : (
                <Link
                  href="/checkout"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  {isGuest ? "Sign in & Checkout" : "Proceed to Checkout"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}

              <Link
                href="/products"
                className="mt-3 block text-center text-xs font-semibold text-slate-700 hover:text-slate-950 hover:underline"
              >
                Continue shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
