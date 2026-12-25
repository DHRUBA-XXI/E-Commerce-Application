import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  FolderTree,
  Package,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth/server";

const MODULES = [
  {
    href: "/admin/products",
    title: "Products & Inventory",
    description:
      "Create, edit, archive, and restore catalog items with stock and pricing controls.",
    icon: Package,
  },
  {
    href: "/admin/categories",
    title: "Categories",
    description:
      "Organize storefront departments with duplicate-name and product-assignment protection.",
    icon: FolderTree,
  },
  {
    href: "/admin/orders",
    title: "Orders & Fulfillment",
    description:
      "Filter all customer orders, advance fulfillment statuses, and spot refund-flagged payments.",
    icon: ClipboardList,
  },
] as const;

export default async function AdminHomePage() {
  const admin = await requireAdmin("/admin");

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <p className="text-xs font-bold tracking-wide text-indigo-700 uppercase">
          MaitraStore Administration
        </p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          Welcome back, {admin.firstName?.trim() || admin.email}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a workspace below to manage catalog inventory and customer
          orders.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.href}
              href={mod.href}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700 group-hover:bg-indigo-700 group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-950">
                  {mod.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  {mod.description}
                </p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 group-hover:text-indigo-900">
                Manage
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
