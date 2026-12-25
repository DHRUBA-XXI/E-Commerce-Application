import Image from "next/image";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";

const SHOP_LINKS = [
  { href: "/products", label: "All Products" },
  { href: "/products?inStock=true", label: "In-Stock Items" },
  {
    href: "/products?sortBy=price&sortDir=asc",
    label: "Budget Picks (Low to High)",
  },
  { href: "/cart", label: "Shopping Cart" },
] as const;

const ACCOUNT_LINKS = [
  { href: "/profile", label: "My Profile" },
  { href: "/orders", label: "Order History" },
  { href: "/checkout", label: "Checkout" },
  { href: "/login", label: "Sign In" },
  { href: "/register", label: "Create Account" },
] as const;

export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white text-slate-800">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              aria-label="MaitraStore Home"
              className="inline-flex items-center"
            >
              <Image
                src="/brand/maitrastore-navbar.png"
                alt="MaitraStore"
                width={200}
                height={40}
                className="h-8 w-auto object-contain"
              />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-slate-600">
              Your everyday online storefront for home, kitchen, desk, pantry,
              and personal care essentials—backed by transparent INR pricing and
              real-time inventory.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              100% Secure Payments via Razorpay
            </div>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-bold tracking-wider text-slate-950 uppercase">
              Shop
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {SHOP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-slate-700 transition-colors hover:text-slate-950 hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account Links */}
          <div className="lg:col-span-2">
            <h2 className="text-xs font-bold tracking-wider text-slate-950 uppercase">
              Account
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link 
                  href={link.href} prefetch={false}
                  className="text-slate-700 transition-colors hover:text-slate-950 hover:underline"> {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Dummy Customer Care & Store Address */}
          <div className="lg:col-span-4">
            <h2 className="text-xs font-bold tracking-wider text-slate-950 uppercase">
              Customer Support
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                <span>
                  14B Commerce Arcade, Salt Lake Sector V, Kolkata, West Bengal
                  700091, India
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone
                  className="h-4 w-4 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                <a
                  href="tel:+919876500000"
                  className="hover:text-slate-950 hover:underline"
                >
                  +91 98765 00000
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail
                  className="h-4 w-4 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                <a
                  href="mailto:support@maitrastore.example"
                  className="hover:text-slate-950 hover:underline"
                >
                  support@maitrastore.example
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock
                  className="h-4 w-4 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                <span>Mon – Sat, 9:00 AM – 7:00 PM IST</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Payments Strip */}
      <div className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-5 text-xs text-slate-600 sm:flex-row sm:px-6 lg:px-8">
          <p>© {currentYear} MaitraStore Retail Pvt. Ltd. All rights reserved.</p>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">We accept:</span>
            {["UPI", "RuPay", "Visa", "Mastercard", "NetBanking"].map(
              (method) => (
                <span
                  key={method}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-800"
                >
                  {method}
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
