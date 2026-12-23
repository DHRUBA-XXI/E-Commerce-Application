import { z } from "zod";

const PHONE_REGEX = /^(?=(?:\D*\d){10,15}\D*$)\+?\d[\d-]*\d$/;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .max(254, "Email cannot exceed 254 characters")
    .email("Please provide a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .max(254, "Email cannot exceed 254 characters")
      .email("Please provide a valid email address"),
    phoneNumber: z
      .string()
      .transform((val) => val.replace(/\s+/g, ""))
      .refine((val) => val.length > 0, { message: "Phone number is required" })
      .refine((val) => val.length >= 10 && val.length <= 20, {
        message: "Phone number must be between 10 and 20 characters",
      })
      .refine((val) => PHONE_REGEX.test(val), {
        message:
          "Phone number must contain 10 to 15 digits and only digits, hyphens, or a leading +",
      }),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password cannot exceed 72 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(100, "First name cannot exceed 100 characters"),
  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required")
    .max(100, "Last name cannot exceed 100 characters"),
  shippingAddress: z
    .string()
    .trim()
    .min(1, "Shipping address is required")
    .max(400, "Shipping address cannot exceed 400 characters"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ProfileUpdateFormValues = z.infer<typeof profileUpdateSchema>;

export function extractZodFieldErrors(
  error: z.ZodError
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}
