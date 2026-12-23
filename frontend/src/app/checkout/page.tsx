import { requireCurrentUser } from "@/lib/auth/server";
import { CheckoutView } from "@/components/checkout/CheckoutView";

interface CheckoutPageProps {
  searchParams: Promise<{ resume?: string | string[] }>;
}

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps) {
  const user = await requireCurrentUser("/checkout");
  const params = await searchParams;
  const resumeRaw = Array.isArray(params.resume)
    ? params.resume[0]
    : params.resume;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          Checkout
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Confirm your delivery details and complete payment securely via
          Razorpay.
        </p>
      </div>
      <CheckoutView initialUser={user} autoResume={resumeRaw === "1"} />
    </section>
  );
}
