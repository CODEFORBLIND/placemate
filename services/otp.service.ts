import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import * as otpRepo from "@/repositories/otp.repository";
import type { OtpPurpose } from "@/repositories/otp.repository";
import { sendOtpEmail } from "@/lib/email";
import { AppError, ValidationError } from "./errors";

const OTP_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 45;
const MAX_ATTEMPTS = 5;

function getOtpSecret(): string {
  return process.env.JWT_SECRET || "dev-secret-change-in-production";
}

function hashOtp(email: string, purpose: OtpPurpose, code: string): string {
  return createHmac("sha256", getOtpSecret())
    .update(`${email.trim().toLowerCase()}:${purpose}:${code}`)
    .digest("hex");
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function generateSixDigitCode(): string {
  return String(randomInt(100000, 1000000));
}

export async function issueOtp(
  userId: number,
  email: string,
  purpose: OtpPurpose,
  options: { enforceCooldown?: boolean } = { enforceCooldown: true },
): Promise<{
  expiresInMinutes: number;
  resendCooldownSeconds: number;
  deliveryMode: "smtp" | "console";
}> {
  const normalized = email.trim().toLowerCase();

  if (options.enforceCooldown !== false) {
    const latest = await otpRepo.findLatestAny(normalized, purpose);
    if (latest) {
      const elapsedSeconds = Math.floor(
        (Date.now() - new Date(latest.created_at).getTime()) / 1000,
      );
      if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
        const wait = RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        throw new AppError(
          `A verification code was just sent. Please wait ${wait} second${wait === 1 ? "" : "s"} before requesting a new one.`,
          429,
        );
      }
    }
  }

  const code = generateSixDigitCode();
  const codeHash = hashOtp(normalized, purpose, code);
  const expiresAt = new Date(
    Date.now() + OTP_TTL_MINUTES * 60 * 1000,
  ).toISOString();

  await otpRepo.invalidatePending(normalized, purpose);
  await otpRepo.create({
    user_id: userId,
    email: normalized,
    purpose,
    code_hash: codeHash,
    attempts: 0,
    max_attempts: MAX_ATTEMPTS,
    expires_at: expiresAt,
  });

  try {
    const result = await sendOtpEmail({
      to: normalized,
      otp: code,
      purpose,
      expiresInMinutes: OTP_TTL_MINUTES,
    });
    return {
      expiresInMinutes: OTP_TTL_MINUTES,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
      deliveryMode: result.mode,
    };
  } catch (err) {
    console.error("[otp] Failed to send OTP email:", err);
    throw new AppError(
      "Could not send the verification email. Please check SMTP configuration and try again.",
      502,
    );
  }
}

export async function verifyAndConsumeOtp(
  email: string,
  purpose: OtpPurpose,
  code: string,
): Promise<{ userId: number; email: string }> {
  const normalized = email.trim().toLowerCase();
  const record = await otpRepo.findLatestActive(normalized, purpose);

  if (!record) {
    throw new ValidationError(
      "No active verification code found. Request a new code and try again.",
      { otp: ["No active verification code found. Request a new code."] },
    );
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await otpRepo.markConsumed(record.id);
    throw new ValidationError(
      "This verification code has expired. Request a new 6-digit code.",
      { otp: ["Code has expired. Click 'Resend code' to get a new one."] },
    );
  }

  if (record.attempts >= record.max_attempts) {
    await otpRepo.markConsumed(record.id);
    throw new ValidationError(
      "Too many incorrect attempts. Request a new 6-digit code.",
      { otp: ["Too many incorrect attempts. Request a new code."] },
    );
  }

  const candidateHash = hashOtp(normalized, purpose, code.trim());
  const matches = safeCompareHex(candidateHash, record.code_hash);

  if (!matches) {
    const nextAttempts = record.attempts + 1;
    const exhausted = nextAttempts >= record.max_attempts;
    await otpRepo.incrementAttempts(record.id, nextAttempts, exhausted);
    const remaining = Math.max(0, record.max_attempts - nextAttempts);
    const msg = exhausted
      ? "Incorrect code. Maximum attempts reached — please request a new code."
      : `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`;
    throw new ValidationError(msg, { otp: [msg] });
  }

  await otpRepo.markConsumed(record.id);
  return { userId: record.user_id, email: record.email };
}
