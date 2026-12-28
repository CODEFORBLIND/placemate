import { NextRequest } from "next/server";
import { authService } from "@/services";
import { handleError, ok } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await authService.resendOtp(body);
    return ok(result, "A new 6-digit verification code has been sent to your email.");
  } catch (error) {
    return handleError(error);
  }
}
