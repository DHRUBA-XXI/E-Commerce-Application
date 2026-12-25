"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/hooks/useAdminInventory";
import { useCurrentUser } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api/error";
import { extractZodFieldErrors } from "@/lib/validators/auth";
import { categorySchema } from "@/lib/validators/inventory";
import type { CategoryResponseDTO } from "@/types/inventory";

export function AdminCategoriesView() {
  const { data: liveUser } = useCurrentUser();
  const categoriesQuery = useCategories(liveUser !== null);
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const isSaving = createCategory.isPending || updateCategory.isPending;

  function startEdit(category: CategoryResponseDTO) {
    setEditingId(category.id);
    setName(category.name);
    setDescription(category.description);
    setFieldErrors({});
    setFormError(null);
    setBannerMessage(null);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setDescription("");
    setFieldErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setBannerMessage(null);

    const parsed = categorySchema.safeParse({ name, description });
    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors(parsed.error));
      return;
    }

    try {
      if (editingId !== null) {
        await updateCategory.mutateAsync({
          id: editingId,
          payload: parsed.data,
        });
        setBannerMessage({
          type: "success",
          text: `Updated category "${parsed.data.name}".`,
        });
      } else {
        await createCategory.mutateAsync(parsed.data);
        setBannerMessage({
          type: "success",
          text: `Created category "${parsed.data.name}".`,
        });
      }
      resetForm();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError("Unable to save category. Please try again.");
      }
    }
  }

  async function handleDelete(category: CategoryResponseDTO) {
    const confirmed = window.confirm(
      `Delete category "${category.name}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setBannerMessage(null);
    setDeletingId(category.id);
    try {
      await deleteCategory.mutateAsync(category.id);
      if (editingId === category.id) {
        resetForm();
      }
      setBannerMessage({
        type: "success",
        text: `Deleted category "${category.name}".`,
      });
    } catch (err) {
      setBannerMessage({
        type: "error",
        text:
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Could not delete category.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  const categories = categoriesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">
          Categories
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create, rename, or remove product categories. Categories with assigned
          products cannot be deleted.
        </p>
      </div>

      {bannerMessage && (
        <div
          role={bannerMessage.type === "error" ? "alert" : "status"}
          className={`flex items-start gap-2.5 rounded-xl border p-4 text-sm font-medium ${
            bannerMessage.type === "error"
              ? "border-red-300 bg-red-50 text-red-800"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          {bannerMessage.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          )}
          <span>{bannerMessage.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Create / Edit Category Form */}
        <div className="lg:col-span-4">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-950">
              {editingId !== null
                ? `Edit Category #${editingId}`
                : "New Category"}
            </h2>

            {formError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
              >
                {formError}
              </p>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="category-name"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Category name
                </label>
                <input
                  id="category-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kitchen & Dining"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="category-description"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Description
                </label>
                <textarea
                  id="category-description"
                  rows={4}
                  required
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of products in this department..."
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-600">
                  {description.trim().length}/500 characters
                </p>
                {fieldErrors.description && (
                  <p className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {isSaving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Category"
                      : "Create Category"}
                </button>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Category Table */}
        <div className="lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {categoriesQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading categories...
              </div>
            ) : categories.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-slate-600">
                No categories found. Create your first category on the left.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold tracking-wide text-slate-700 uppercase">
                    <tr>
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {categories.map((cat) => {
                      const isDeleting = deletingId === cat.id;
                      const isSelected = editingId === cat.id;

                      return (
                        <tr
                          key={cat.id}
                          className={isSelected ? "bg-indigo-50/50" : "bg-white"}
                        >
                          <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                            #{cat.id}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-bold text-slate-950">
                              {cat.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {cat.description}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEdit(cat)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(cat)}
                                disabled={isDeleting}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
