import { NextRequest } from "next/server";
import { authService } from "@/services";
import { setAuthCookie } from "@/lib/auth";
import { handleError, created } from "@/lib/api-helpers";

/**
 * Public student self-registration.
 * Creates the user account and sets the session cookie immediately so the
 * student can proceed to complete their profile and submit it for PC approval.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, user } = await authService.register(body);
    const response = created(
      user,
      "Account created! Complete your profile to submit for PC approval.",
    );
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    return handleError(error);
  }
}
