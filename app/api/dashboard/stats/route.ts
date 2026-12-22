import { NextRequest } from "next/server";
import { dashboardService } from "@/services";
import { handleError, ok } from "@/lib/api-helpers";
import { getSession, requirePc } from "@/lib/session";

export const dynamic = "force-dynamic";

/** GET /api/dashboard/stats -> live KPI counts for the Placement Cell dashboard. */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    requirePc(session);
    const stats = await dashboardService.getPcStats();
    return ok(stats);
  } catch (error) {
    return handleError(error);
  }
}
