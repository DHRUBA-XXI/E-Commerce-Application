import { redirect } from "next/navigation";
import { getCurrentUserServer } from "@/lib/auth/server";
import { getSafeRedirectPath } from "@/lib/auth/redirect";
import { RegisterForm } from "@/components/auth/RegisterForm";

interface RegisterPageProps {
  searchParams: Promise<{
    next?: string | string[];
  }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = getSafeRedirectPath(rawNext, "/");

  const result = await getCurrentUserServer();
  if (result.status === "authenticated") {
    redirect(nextPath);
  }

  return (
    <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <RegisterForm nextPath={nextPath} />
    </section>
  );
}
