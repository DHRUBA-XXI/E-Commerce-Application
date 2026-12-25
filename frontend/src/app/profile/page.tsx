import { requireCurrentUser } from "@/lib/auth/server";
import { ProfileForm } from "@/components/profile/ProfileForm";

export default async function ProfilePage() {
  const user = await requireCurrentUser("/profile");

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          My Profile
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your name and default delivery address for checkout.
        </p>
      </div>
      <ProfileForm initialUser={user} />
    </section>
  );
}
