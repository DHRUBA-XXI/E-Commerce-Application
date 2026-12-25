"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Shield,
  UserCheck,
} from "lucide-react";
import { useCurrentUser, useUpdateProfile } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api/error";
import {
  extractZodFieldErrors,
  profileUpdateSchema,
} from "@/lib/validators/auth";
import type { CurrentUserResponseDTO } from "@/types/auth";

interface ProfileFormProps {
  initialUser: CurrentUserResponseDTO;
}

export function ProfileForm({ initialUser }: ProfileFormProps) {
  const { data: liveUser } = useCurrentUser();
  const user = liveUser ?? initialUser;
  const updateProfile = useUpdateProfile();

  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [shippingAddress, setShippingAddress] = useState(
    user.shippingAddress ?? ""
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFirstName(user.firstName ?? "");
    setLastName(user.lastName ?? "");
    setShippingAddress(user.shippingAddress ?? "");
  }, [user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSavedNotice(false);

    const parsed = profileUpdateSchema.safeParse({
      firstName,
      lastName,
      shippingAddress,
    });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    try {
      await updateProfile.mutateAsync(parsed.data);
      setSavedNotice(true);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError("Unable to update your profile. Please try again.");
      }
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Account Summary Card */}
      <aside className="lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-950">
              Account Details
            </h2>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                user.role === "ADMINISTRATOR"
                  ? "bg-indigo-100 text-indigo-800"
                  : "bg-slate-100 text-slate-800"
              }`}
            >
              {user.role}
            </span>
          </div>

          <dl className="mt-5 space-y-3.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div className="min-w-0">
                <dt className="text-xs font-semibold text-slate-600 uppercase">
                  Email
                </dt>
                <dd className="truncate font-medium text-slate-950">
                  {user.email}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-semibold text-slate-600 uppercase">
                  Phone Number
                </dt>
                <dd className="font-medium text-slate-950">
                  {user.phoneNumber}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <dt className="text-xs font-semibold text-slate-600 uppercase">
                  Checkout Readiness
                </dt>
                <dd className="mt-0.5">
                  {user.profileComplete ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Profile complete
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Missing shipping details
                    </span>
                  )}
                </dd>
              </div>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-2 border-t border-slate-100 pt-4">
            <Link
              href="/orders"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-center text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              View Order History
            </Link>
            {user.role === "ADMINISTRATOR" && (
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Open Admin Dashboard
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Editable Shipping Profile Form */}
      <div className="lg:col-span-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h2 className="text-lg font-bold text-slate-950">
            Personal &amp; Shipping Information
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            This address is snapshotted onto each new order during checkout.
          </p>

          {savedNotice && (
            <div
              role="status"
              className="mt-5 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              Profile updated successfully.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-first-name"
                  className="block text-sm font-semibold text-slate-900"
                >
                  First name
                </label>
                <input
                  id="profile-first-name"
                  type="text"
                  required
                  maxLength={100}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                  placeholder="Enter your first name"
                />
                {fieldErrors.firstName && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="profile-last-name"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Last name
                </label>
                <input
                  id="profile-last-name"
                  type="text"
                  required
                  maxLength={100}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                  placeholder="Enter your last name"
                />
                {fieldErrors.lastName && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.lastName}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-shipping-address"
                className="block text-sm font-semibold text-slate-900"
              >
                Default shipping address
              </label>
              <textarea
                id="profile-shipping-address"
                rows={4}
                required
                maxLength={400}
                value={shippingAddress}
                onChange={(e) => {
                  setShippingAddress(e.target.value);
                  setSavedNotice(false);
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                placeholder="Flat/House No., Street, Landmark, City, State, PIN Code"
              />
              <p className="mt-1 text-xs text-slate-600">
                {shippingAddress.trim().length}/400 characters
              </p>
              {fieldErrors.shippingAddress && (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {fieldErrors.shippingAddress}
                </p>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateProfile.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {updateProfile.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
