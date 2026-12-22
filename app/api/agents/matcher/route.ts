import { NextRequest } from "next/server";
import { jobService, matcherService } from "@/services";
import { ValidationError } from "@/services/errors";
import { getFlag, getNumber, handleError, ok } from "@/lib/api-helpers";
import { getSession, ownStudentId, requireApproved } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/agents/matcher
 *   - Student (default): returns active jobs sorted by pgvector Match %
 *   - Student (?jobId=123&explain=true): returns Match % + concise AI explanation for that job
 *   - PC (?jobId=123): ranks approved candidates for a job using pgvector cosine similarity
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const jobId = getNumber(request, "jobId");
    const limit = Math.min(getNumber(request, "limit") ?? 50, 100);
    const explain = getFlag(request, "explain") === true;

    if (session.isPc && jobId !== undefined && !explain) {
      const candidates = await matcherService.rankCandidatesForJob(jobId, limit);
      return ok(candidates);
    }

    requireApproved(session);
    const studentId = ownStudentId(session);

    if (jobId !== undefined && explain) {
      const result = await matcherService.explainJobMatch(studentId, jobId);
      return ok(result);
    }

    const jobs = await jobService.listForStudent(studentId, {
      sortBy: "match",
      page: 1,
      limit,
    });
    return ok(jobs);
  } catch (error) {
    return handleError(error);
  }
}

/**
 * POST /api/agents/matcher
 *   - Student: refreshes their own pgvector profile embedding
 *   - PC ({ backfill: true }): backfills missing embeddings for active jobs & students
 *   - PC ({ jobId: 123 }): refreshes embedding for a single job
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    const body = await request.json().catch(() => ({}));

    if (session.isPc && body?.backfill === true) {
      const summary = await matcherService.backfillMissingEmbeddings();
      return ok(summary, "Embeddings synchronized");
    }

    if (session.isPc && typeof body?.jobId === "number") {
      if (!Number.isInteger(body.jobId) || body.jobId <= 0) {
        throw new ValidationError("Valid jobId is required");
      }
      const synced = await matcherService.syncJobEmbedding(body.jobId);
      return ok({ synced }, synced ? "Job embedding updated" : "AI not configured");
    }

    const studentId = ownStudentId(session);
    const synced = await matcherService.syncStudentEmbedding(studentId);
    return ok(
      { synced },
      synced ? "Profile embedding updated" : "AI not configured",
    );
  } catch (error) {
    return handleError(error);
  }
}
