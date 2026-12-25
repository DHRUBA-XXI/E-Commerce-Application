"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useCurrentUser, useLogout } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";

export function SiteHeader() {
  const pathname = usePathname();
  const { data: user } = useCurrentUser();
  const { totalItemCount, isLoading: cartLoading } = useCart();
  const logoutMutation = useLogout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin = user?.role === "ADMINISTRATOR";
  const displayName = user ? user.firstName?.trim() || user.email : null;
  const showCartBadge = !cartLoading && totalItemCount > 0;

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const navLinkClass = (href: string) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive(href)
        ? "bg-slate-900 text-white"
        : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            aria-label="MaitraStore Home"
            className="flex shrink-0 items-center rounded-md py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Image
              src="/brand/maitrastore-navbar.png"
              alt="MaitraStore"
              width={220}
              height={44}
              priority
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <Link href="/products" className={navLinkClass("/products")}>
              Shop
            </Link>
            <Link href="/cart" className={navLinkClass("/cart")}>
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span>Cart</span>
              {showCartBadge && (
                <span
                  aria-label={`${totalItemCount} items in cart`}
                  className={`ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                    isActive("/cart")
                      ? "bg-white text-slate-950"
                      : "bg-indigo-700 text-white"
                  }`}
                >
                  {totalItemCount > 99 ? "99+" : totalItemCount}
                </span>
              )}
            </Link>
            {user && (
              <Link href="/orders" className={navLinkClass("/orders")}>
                <Package className="h-4 w-4" aria-hidden="true" />
                Orders
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive("/admin")
                    ? "bg-indigo-700 text-white"
                    : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Desktop Account Actions */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link
                href="/profile"
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive("/profile")
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span className="max-w-[180px] truncate">{displayName}</span>
              </Link>
              <button
                type="button"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {logoutMutation.isPending ? "Signing out..." : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3.5 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 hover:text-slate-950"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
              >
                Create account
              </Link>
            </>
          )}
        </div>

        {/* Mobile Cart + Menu */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/cart"
            aria-label="Shopping cart"
            className="relative inline-flex items-center justify-center rounded-md border border-slate-300 p-2 text-slate-800 hover:bg-slate-100"
          >
            <ShoppingCart className="h-5 w-5" />
            {showCartBadge && (
              <span className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-700 px-1 text-[11px] font-bold text-white">
                {totalItemCount > 99 ? "99+" : totalItemCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-md border border-slate-300 p-2 text-slate-800 hover:bg-slate-100"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <Link
              href="/products"
              onClick={() => setMobileMenuOpen(false)}
              className={navLinkClass("/products")}
            >
              Shop
            </Link>
            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className={navLinkClass("/cart")}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              Cart {showCartBadge ? `(${totalItemCount})` : ""}
            </Link>
            {user && (
              <>
                <Link
                  href="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass("/orders")}
                >
                  <Package className="h-4 w-4" aria-hidden="true" />
                  Orders
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass("/profile")}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  Profile ({displayName})
                </Link>
              </>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass("/admin")}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin Dashboard
              </Link>
            )}

            <div className="mt-2 border-t border-slate-200 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logoutMutation.mutate();
                  }}
                  disabled={logoutMutation.isPending}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {logoutMutation.isPending ? "Signing out..." : "Sign out"}
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-md border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-slate-900 hover:bg-slate-50"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-md bg-slate-900 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
