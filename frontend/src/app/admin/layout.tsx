import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth/server";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Authoritative server-side role verification via GET /users/me.
  // - Guest / expired token -> /login?next=/admin(&reason=expired)
  // - Authenticated CUSTOMER -> /
  await requireAdmin("/admin");

  return <div className="min-h-screen bg-slate-50 text-slate-900">{children}</div>;
}
