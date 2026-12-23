import { requireAdmin } from "@/lib/auth/server";

export default async function AdminHomePage() {
  const admin = await requireAdmin("/admin");

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <span className="inline-flex rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
          ADMINISTRATOR
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-950">
          MaitraStore Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-700">
          Signed in as <span className="font-semibold">{admin.email}</span>.
          Category, Product, and Order management will live here.
        </p>
      </div>
    </section>
  );
}
