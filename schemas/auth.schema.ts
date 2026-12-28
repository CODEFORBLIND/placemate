import { z } from "zod";

export const emailField = z
  .string()
  .trim()
  .min(1, { message: "Email address is required" })
  .toLowerCase()
  .email({ message: "Enter a valid email address (e.g., student@unipune.ac.in)" });

export const passwordField = z
  .string()
  .min(8, { message: "Password must be at least 8 characters long" })
  .max(72, { message: "Password must be at most 72 characters" })
  .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
    message: "Password must include at least one letter and one number",
  });

export const otpField = z
  .string()
  .trim()
  .regex(/^\d{6}$/, {
    message: "Enter the 6-digit verification code sent to your email",
  });

export const otpPurposeEnum = z.enum(["VERIFY_EMAIL", "RESET_PASSWORD"]);

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, { message: "Password is required" }),
});

export const registerSchema = z.object({
  email: emailField,
  password: passwordField,
});

export const verifyEmailSchema = z.object({
  email: emailField,
  otp: otpField,
});

export const resendOtpSchema = z.object({
  email: emailField,
  purpose: otpPurposeEnum,
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordWithOtpSchema = z.object({
  email: emailField,
  otp: otpField,
  newPassword: passwordField,
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, { message: "Current password is required" }),
  newPassword: passwordField,
});

export const resetUserPasswordSchema = z.object({
  newPassword: passwordField,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordWithOtpInput = z.infer<
  typeof resetPasswordWithOtpSchema
>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
