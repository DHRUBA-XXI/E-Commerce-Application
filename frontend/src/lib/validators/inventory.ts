import { z } from "zod";

const IMAGE_URL_REGEX = /^(?:https?:\/\/[^/\s][^\s]*|\/[^/\s][^\s]*)$/;
const PRICE_DIGITS_REGEX = /^\d{1,10}(?:\.\d{1,2})?$/;

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(100, "Category name cannot exceed 100 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Category description is required")
    .max(500, "Category description cannot exceed 500 characters"),
});

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(150, "Product name cannot exceed 150 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Product description is required")
    .max(2000, "Product description cannot exceed 2000 characters"),
  price: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      if (!val) {
        ctx.addIssue({ code: "custom", message: "Price is required" });
        return;
      }
      if (!PRICE_DIGITS_REGEX.test(val)) {
        ctx.addIssue({
          code: "custom",
          message:
            "Price can have up to 10 integer digits and 2 decimal places",
        });
        return;
      }
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0.01) {
        ctx.addIssue({
          code: "custom",
          message: "Price must be at least ₹0.01",
        });
      }
    })
    .transform((val) => Number(val)),
  stockQuantity: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      if (!val) {
        ctx.addIssue({
          code: "custom",
          message: "Stock quantity is required",
        });
        return;
      }
      if (!/^\d+$/.test(val)) {
        ctx.addIssue({
          code: "custom",
          message: "Stock quantity must be a whole number (0 or greater)",
        });
        return;
      }
      const num = Number(val);
      if (!Number.isSafeInteger(num) || num < 0) {
        ctx.addIssue({
          code: "custom",
          message: "Stock quantity cannot be negative",
        });
      }
    })
    .transform((val) => Number(val)),
  categoryId: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      if (!val) {
        ctx.addIssue({ code: "custom", message: "Category is required" });
        return;
      }
      const num = Number(val);
      if (!Number.isInteger(num) || num <= 0) {
        ctx.addIssue({
          code: "custom",
          message: "Please select a valid category",
        });
      }
    })
    .transform((val) => Number(val)),
  imageUrl: z
    .string()
    .trim()
    .max(500, "Image URL cannot exceed 500 characters")
    .refine((val) => val === "" || IMAGE_URL_REGEX.test(val), {
      message:
        "Image URL must start with http://, https://, or / (not //) and contain no spaces",
    })
    .transform((val) => (val === "" ? null : val)),
});


export type CategoryFormValues = z.infer<typeof categorySchema>;
export type ProductValidatedValues = z.infer<typeof productFormSchema>;
