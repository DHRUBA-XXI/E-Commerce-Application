import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/server";
import { AdminNav } from "@/components/admin/AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Authoritative server-side role verification via GET /users/me.
  // Guest / expired -> /login?next=/admin(&reason=expired)
  // CUSTOMER -> /
  await requireAdmin("/admin");

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900">
      <AdminNav />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}
