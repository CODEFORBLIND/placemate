import { NextRequest } from "next/server";
import { authService } from "@/services";
import { handleError, ok } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await authService.forgotPassword(body);
    return ok(
      result,
      "Password reset code sent! Check your email for the 6-digit OTP.",
    );
  } catch (error) {
    return handleError(error);
  }
}
