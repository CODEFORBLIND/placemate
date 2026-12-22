import { NextRequest, NextResponse } from "next/server";
import { tutorService } from "@/services";
import { ValidationError } from "@/services/errors";
import { handleError, ok } from "@/lib/api-helpers";
import { getSession, ownStudentId } from "@/lib/session";

export const dynamic = "force-dynamic";

/** GET /api/agents/tutor -> returns the student's past assessment history and cooldown status. */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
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
          nextAvailableAt: result.nextAvailableAt,
          lastScore: result.lastScore,
          maxScore: result.maxScore,
          report: result.report,
          error:
            "You have already completed an assessment in the last 24 hours.",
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

/** PATCH /api/agents/tutor -> grades submitted answers and returns the detailed report. */
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    const studentId = ownStudentId(session);
    const body = await request.json();

    const assessmentId = Number(body?.assessmentId);
    const answers = body?.answers as Record<number, string> | undefined;
    if (!Number.isInteger(assessmentId) || !answers || typeof answers !== "object") {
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
      score: graded.score,
      maxScore: graded.maxScore,
      report: graded.report,
    });
  } catch (error) {
    return handleError(error);
  }
}
