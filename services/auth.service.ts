import * as userRepo from "@/repositories/user.repository";
import * as studentRepo from "@/repositories/student.repository";
import * as otpService from "@/services/otp.service";
import { hashPassword, verifyPassword, signToken } from "@/lib/auth";
import {
  AppError,
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  ValidationError,
  validate,
} from "./errors";
import {
  loginSchema,
  registerSchema,
  verifyEmailSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordWithOtpSchema,
  changePasswordSchema,
  resetUserPasswordSchema,
  type LoginInput,
  type RegisterInput,
  type VerifyEmailInput,
  type ResendOtpInput,
  type ForgotPasswordInput,
  type ResetPasswordWithOtpInput,
  type ChangePasswordInput,
  type ResetUserPasswordInput,
} from "@/schemas/auth.schema";

export type {
  LoginInput,
  RegisterInput,
  VerifyEmailInput,
  ResendOtpInput,
  ForgotPasswordInput,
  ResetPasswordWithOtpInput,
  ChangePasswordInput,
  ResetUserPasswordInput,
};

/**
 * Registers a new student account in unverified state and delivers a 6-digit
 * verification OTP to the provided email. If an unverified account already
 * exists for this email, refreshes its password and sends a new OTP.
 */
export async function register(input: RegisterInput) {
  const data = validate(registerSchema, input);
  const existing = await userRepo.findByEmail(data.email);

  let user;
  if (existing) {
    if (existing.email_verified_at) {
      throw new ConflictError(
        "This email is already registered. Sign in instead or use Forgot Password.",
      );
    }
    user = await userRepo.update(existing.id, {
      password_hash: await hashPassword(data.password),
      is_active: true,
    });
  } else {
    user = await userRepo.create({
      email: data.email,
      password_hash: await hashPassword(data.password),
      is_active: true,
      email_verified_at: null,
    });
  }

  const otpInfo = await otpService.issueOtp(
    user.id,
    user.email,
    "VERIFY_EMAIL",
    { enforceCooldown: false },
  );

  return {
    requiresVerification: true as const,
    email: user.email,
    expiresInMinutes: otpInfo.expiresInMinutes,
    resendCooldownSeconds: otpInfo.resendCooldownSeconds,
    deliveryMode: otpInfo.deliveryMode,
  };
}

/**
 * Verifies a 6-digit email OTP, activates the account, and returns a signed
 * session JWT so the student can immediately proceed to profile onboarding.
 */
export async function verifyEmail(input: VerifyEmailInput) {
  const data = validate(verifyEmailSchema, input);
  const { userId } = await otpService.verifyAndConsumeOtp(
    data.email,
    "VERIFY_EMAIL",
    data.otp,
  );

  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError("User", userId);
  if (!user.is_active) throw new UnauthorizedError("Account is deactivated");

  const now = new Date().toISOString();
  await userRepo.update(user.id, {
    email_verified_at: user.email_verified_at ?? now,
    last_login_at: now,
  });

  const token = signToken({ userId: user.id, email: user.email });
  return {
    token,
    user: { id: user.id, email: user.email, emailVerified: true },
  };
}

/**
 * Re-issues a fresh 6-digit OTP for either email verification or password reset.
 */
export async function resendOtp(input: ResendOtpInput) {
  const data = validate(resendOtpSchema, input);
  const user = await userRepo.findByEmail(data.email);
  if (!user) {
    throw new NotFoundError("Account with this email");
  }
  if (!user.is_active) {
    throw new UnauthorizedError("Account is deactivated");
  }
  if (data.purpose === "VERIFY_EMAIL" && user.email_verified_at) {
    throw new ValidationError(
      "This email is already verified. You can sign in directly.",
    );
  }

  const otpInfo = await otpService.issueOtp(user.id, user.email, data.purpose, {
    enforceCooldown: true,
  });

  return {
    email: user.email,
    purpose: data.purpose,
    ...otpInfo,
  };
}

/**
 * Sends a 6-digit password reset OTP to the user's registered email.
 */
export async function forgotPassword(input: ForgotPasswordInput) {
  const data = validate(forgotPasswordSchema, input);
  const user = await userRepo.findByEmail(data.email);
  if (!user) {
    throw new NotFoundError("Account with this email");
  }
  if (!user.is_active) {
    throw new UnauthorizedError("Account is deactivated");
  }

  const otpInfo = await otpService.issueOtp(
    user.id,
    user.email,
    "RESET_PASSWORD",
    { enforceCooldown: true },
  );

  return {
    email: user.email,
    ...otpInfo,
  };
}

/**
 * Resets a user's password after verifying the 6-digit OTP sent to their email.
 */
export async function resetPasswordWithOtp(input: ResetPasswordWithOtpInput) {
  const data = validate(resetPasswordWithOtpSchema, input);
  const { userId } = await otpService.verifyAndConsumeOtp(
    data.email,
    "RESET_PASSWORD",
    data.otp,
  );

  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError("User", userId);
  if (!user.is_active) throw new UnauthorizedError("Account is deactivated");

  await userRepo.update(user.id, {
    password_hash: await hashPassword(data.newPassword),
    email_verified_at: user.email_verified_at ?? new Date().toISOString(),
  });

  return { id: user.id, email: user.email };
}

export async function login(input: LoginInput) {
  const data = validate(loginSchema, input);
  const user = await userRepo.findByEmail(data.email);
  if (!user) throw new UnauthorizedError("Invalid email or password");
  if (!user.is_active) throw new UnauthorizedError("Account is deactivated");

  const valid = await verifyPassword(data.password, user.password_hash);
  if (!valid) throw new UnauthorizedError("Invalid email or password");

  if (!user.email_verified_at) {
    // Automatically ensure a fresh OTP is available if cooldown allows
    await otpService
      .issueOtp(user.id, user.email, "VERIFY_EMAIL", { enforceCooldown: true })
      .catch(() => null);

    throw new AppError(
      "Please verify your email address with the 6-digit OTP sent to your inbox before signing in.",
      403,
      "EMAIL_NOT_VERIFIED",
    );
  }

  await userRepo.update(user.id, {
    last_login_at: new Date().toISOString(),
  });

  const token = signToken({ userId: user.id, email: user.email });
  return {
    token,
    user: { id: user.id, email: user.email, emailVerified: true },
  };
}

export async function getMe(userId: number) {
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError("User", userId);

  const student = await studentRepo.findByUserId(user.id);
  const isPc =
    student?.pc_role === "MEMBER" || student?.pc_role === "COORDINATOR";

  return {
    user: {
      id: user.id,
      email: user.email,
      isActive: user.is_active,
      emailVerified: Boolean(user.email_verified_at),
    },
    student,
    isPc,
    isApproved: student?.profile_status === "APPROVED",
  };
}

export async function changePassword(
  userId: number,
  input: ChangePasswordInput,
) {
  const data = validate(changePasswordSchema, input);
  const user = await userRepo.findById(userId);
  if (!user) throw new UnauthorizedError("Please log in again");

  const valid = await verifyPassword(data.oldPassword, user.password_hash);
  if (!valid) {
    throw new ValidationError("Current password is incorrect", {
      oldPassword: ["Current password is incorrect"],
    });
  }

  await userRepo.update(user.id, {
    password_hash: await hashPassword(data.newPassword),
  });
  return { id: user.id, email: user.email };
}

export async function resetUserPassword(
  userId: number,
  input: ResetUserPasswordInput,
) {
  const data = validate(resetUserPasswordSchema, input);
  const user = await userRepo.findById(userId);
  if (!user) throw new NotFoundError("User", userId);

  await userRepo.update(user.id, {
    password_hash: await hashPassword(data.newPassword),
  });
  return { id: user.id, email: user.email };
}

export async function refreshToken(userId: number) {
  const user = await userRepo.findById(userId);
  if (!user) throw new UnauthorizedError("Please log in again");
  if (!user.is_active) throw new UnauthorizedError("Account is deactivated");
  return signToken({ userId: user.id, email: user.email });
}
