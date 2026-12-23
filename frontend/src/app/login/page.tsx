import { redirect } from "next/navigation";
import { getCurrentUserServer } from "@/lib/auth/server";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { LoginForm } from "@/components/auth/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string | string[];
    reason?: string | string[];
    registered?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = getSafeRedirectPath(firstParam(params.next), "/");
  const reason = firstParam(params.reason);
  const justRegistered = firstParam(params.registered) === "1";

  // Authoritative check (never redirects on expired cookies -> zero loops)
  if (reason !== "expired") {
    const result = await getCurrentUserServer();
    if (result.status === "authenticated") {
      redirect(nextPath);
    }
  }

  return (
    <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <LoginForm
        nextPath={nextPath}
        reason={reason}
        justRegistered={justRegistered}
      />
    </section>
  );
}
