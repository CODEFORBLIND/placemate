import { NextRequest, NextResponse } from "next/server";
import { tutorService } from "@/services";
import { ValidationError } from "@/services/errors";
import { handleError, ok } from "@/lib/api-helpers";
import { getSession, ownStudentId } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/agents/tutor
 * - Default: returns the student's past assessment history and 24-hour cooldown status.
 * - `?assessmentId=<id>`: returns the detailed graded report for that completed assessment.
 * - `?report=latest`: returns the detailed graded report for the student's latest completed assessment.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const { searchParams } = new URL(request.url);

    const assessmentIdParam = searchParams.get("assessmentId");
    const reportParam = searchParams.get("report");

    if (assessmentIdParam !== null) {
      const assessmentId = Number(assessmentIdParam);
      if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
        throw new ValidationError("Valid assessmentId is required");
      }
      const report = await tutorService.getAssessmentReport(
        studentId,
        assessmentId,
      );
      return ok(report);
    }

    if (reportParam === "latest") {
      const report = await tutorService.getAssessmentReport(studentId);
      return ok(report);
    }

    const history = await tutorService.getHistory(studentId);
    return ok(history);
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/agents/tutor -> starts a new 5-question AI assessment or resumes an active one. */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const result = await tutorService.startOrResumeAssessment(studentId);

    if (result.locked) {
      return NextResponse.json(
        {
          locked: true,
          assessmentId: result.assessmentId,
          title: result.title,
          completedAt: result.completedAt,
          nextAvailableAt: result.nextAvailableAt,
          serverNow: result.serverNow,
          lastScore: result.lastScore,
          maxScore: result.maxScore,
          report: result.report,
          error:
            "You have already completed your daily assessment. You can take 1 assessment every 24 hours.",
        },
        { status: 429 },
      );
    }

    return NextResponse.json({
      assessmentId: result.assessmentId,
      questions: result.questions,
      resumed: result.resumed,
    });
  } catch (error) {
    return handleError(error);
  }
}

/** PATCH /api/agents/tutor -> grades submitted answers and returns the detailed report + cooldown timer. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const body = await request.json();

    const assessmentId = Number(body?.assessmentId);
    const answers = body?.answers as Record<number, string> | undefined;
    if (
      !Number.isInteger(assessmentId) ||
      !answers ||
      typeof answers !== "object"
    ) {
      throw new ValidationError("assessmentId and answers are required");
    }

    const graded = await tutorService.submitAnswers(
      studentId,
      assessmentId,
      answers,
    );

    return NextResponse.json({
      success: true,
      assessmentId: graded.assessmentId,
      title: graded.title,
      score: graded.score,
      maxScore: graded.maxScore,
      completedAt: graded.completedAt,
      nextAvailableAt: graded.nextAvailableAt,
      serverNow: graded.serverNow,
      report: graded.report,
    });
  } catch (error) {
    return handleError(error);
  }
}
