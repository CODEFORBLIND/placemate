import { NextRequest } from "next/server";
import { authService } from "@/services";
import { handleError, ok } from "@/lib/api-helpers";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const user = await authService.resetPasswordWithOtp(body);
    return ok(user, "Password updated! You can now sign in with your new password.");
  } catch (error) {
    return handleError(error);
  }
}
