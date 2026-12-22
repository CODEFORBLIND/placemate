import { NextRequest, NextResponse } from "next/server";
import { improvisorService } from "@/services";
import { getFlag, handleError } from "@/lib/api-helpers";
import { getSession, ownStudentId } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/agents/improvisor
 * GET /api/agents/improvisor?refresh=true
 * Returns a cached (or freshly generated) 2-3 sentence career coaching report.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const forceRefresh = getFlag(request, "refresh") === true;

    const result = await improvisorService.getCoachingReport(studentId, {
      forceRefresh,
    });

    return NextResponse.json({
      report: result.report,
      cached: result.cached,
      generatedAt: result.generatedAt,
    });
  } catch (error) {
    return handleError(error);
  }
}
