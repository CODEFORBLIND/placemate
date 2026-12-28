import { NextRequest } from "next/server";
import { authService } from "@/services";
import { handleError, created } from "@/lib/api-helpers";

/**
 * Public student self-registration.
 * Creates an unverified account and sends a 6-digit OTP email.
 * The session cookie is issued only after /api/auth/verify-email succeeds.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await authService.register(body);
    return created(
      result,
      "Verification code sent! Enter the 6-digit OTP sent to your email to continue.",
    );
  } catch (error) {
    return handleError(error);
  }
}
